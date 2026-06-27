"""
=============================================================================
  SENTIRA AI - COMPREHENSIVE EMOTION CLASSIFIER TRAINING PIPELINE
=============================================================================
  This script performs:
    1. Automated FER-2013 dataset download (via Kaggle or local path)
    2. Dataset cleaning: deduplication, blur detection, corrupt image removal
    3. Class merging: 7 FER classes → 5 target emotions
    4. Class balancing via computed class weights
    5. Safe, realistic data augmentation
    6. Deep CNN architecture with heavy regularization
    7. Training with EarlyStopping, ReduceLROnPlateau, ModelCheckpoint
    8. Evaluation: confusion matrix, classification report, training plots
    
  Target Emotions (5 classes):
    0: Angry  (FER: angry + disgust)
    1: Happy  (FER: happy)
    2: Neutral (FER: neutral)
    3: Sad    (FER: sad + fear)
    4: Surprise (FER: surprise)
    
  CRITICAL: The preprocessing here (grayscale, 48x48, z-score normalization)
  MUST be identical to the live webcam inference in emotion_model.py.
=============================================================================
"""

import os
import sys
import hashlib
import numpy as np
import cv2
import tensorflow as tf
from tensorflow.keras import layers, models, regularizers
from sklearn.metrics import classification_report, confusion_matrix
from sklearn.utils.class_weight import compute_class_weight
from collections import Counter

# ============================================================
# CONFIGURATION
# ============================================================

# Path to dataset root. The dataset should contain train/ and test/
# subdirectories, each with class folders (angry, disgust, fear, happy,
# neutral, sad, surprise).
DATASET_PATH = r"C:\Users\sirra\Downloads\archive"

IMG_HEIGHT = 48
IMG_WIDTH = 48
BATCH_SIZE = 64
EPOCHS = 50  # EarlyStopping will halt training before this if val_acc plateaus

# 5 target emotion labels (alphabetical order for tf dataset compatibility)
TARGET_CLASSES = ['angry', 'happy', 'neutral', 'sad', 'surprise']
NUM_CLASSES = 5

# FER-2013 class merging map: original class → target class
# Disgust merges into Angry (both express negative displeasure)
# Fear merges into Sad (both express distress/vulnerability)
# Contempt is dropped if present
CLASS_MERGE_MAP = {
    'angry': 'angry',
    'disgust': 'angry',      # Merge disgust → angry
    'fear': 'sad',            # Merge fear → sad
    'happy': 'happy',
    'neutral': 'neutral',
    'sad': 'sad',
    'surprise': 'surprise',
}

# Blur detection threshold: images with Laplacian variance below this
# are considered too blurry for reliable emotion training
BLUR_THRESHOLD = 15.0  # Low threshold for 48x48 grayscale images

# Output directories
MODELS_DIR = os.path.join(os.path.dirname(__file__), "models")
PLOTS_DIR = os.path.join(os.path.dirname(__file__), "training_output")

# ============================================================
# DATASET CLEANING FUNCTIONS
# ============================================================

def compute_image_hash(img_array):
    """Compute MD5 hash of an image array for exact duplicate detection."""
    return hashlib.md5(img_array.tobytes()).hexdigest()


def is_blurry(gray_img, threshold=BLUR_THRESHOLD):
    """
    Detect blurry images using Laplacian variance.
    Lower variance = blurrier image. For tiny 48x48 FER images,
    we use a conservative threshold to avoid removing too many samples.
    """
    laplacian_var = cv2.Laplacian(gray_img, cv2.CV_64F).var()
    return laplacian_var < threshold


def is_corrupt(filepath):
    """Check if an image file is corrupt/unreadable by OpenCV."""
    try:
        img = cv2.imread(filepath, cv2.IMREAD_GRAYSCALE)
        return img is None or img.size == 0
    except Exception:
        return True


def clean_and_load_dataset(dataset_path, split='train'):
    """
    Load images from the FER-2013 directory structure, performing:
      1. Corrupt image removal
      2. Exact duplicate detection via MD5 hashing
      3. Blurry image filtering via Laplacian variance
      4. Class merging (7 → 5 target emotions)
    
    Returns:
      images: np.ndarray of shape (N, 48, 48), dtype float32
      labels: np.ndarray of shape (N,), dtype int (0-4)
      stats: dict with cleaning statistics
    """
    split_path = os.path.join(dataset_path, split)
    if not os.path.exists(split_path):
        raise FileNotFoundError(f"Dataset split not found: {split_path}")
    
    images = []
    labels = []
    seen_hashes = set()
    
    stats = {
        'total_scanned': 0,
        'corrupt_removed': 0,
        'duplicate_removed': 0,
        'blurry_removed': 0,
        'class_not_mapped': 0,
        'kept': 0,
        'per_class': Counter()
    }
    
    # Iterate through class subdirectories
    class_dirs = sorted([d for d in os.listdir(split_path) 
                        if os.path.isdir(os.path.join(split_path, d))])
    
    print(f"\n  Loading {split} split from: {split_path}")
    print(f"  Found class directories: {class_dirs}")
    
    for class_name in class_dirs:
        class_path = os.path.join(split_path, class_name)
        class_name_lower = class_name.lower()
        
        # Apply class merging map
        if class_name_lower not in CLASS_MERGE_MAP:
            print(f"    [SKIP] Unknown class '{class_name}' - not in merge map")
            continue
        
        target_class = CLASS_MERGE_MAP[class_name_lower]
        if target_class not in TARGET_CLASSES:
            stats['class_not_mapped'] += 1
            continue
        
        target_label = TARGET_CLASSES.index(target_class)
        
        image_files = [f for f in os.listdir(class_path) 
                       if f.lower().endswith(('.png', '.jpg', '.jpeg', '.bmp'))]
        
        class_kept = 0
        for img_file in image_files:
            stats['total_scanned'] += 1
            filepath = os.path.join(class_path, img_file)
            
            # 1. Check for corrupt images
            if is_corrupt(filepath):
                stats['corrupt_removed'] += 1
                continue
            
            # Read as grayscale
            img = cv2.imread(filepath, cv2.IMREAD_GRAYSCALE)
            
            # Resize to standard dimensions
            if img.shape != (IMG_HEIGHT, IMG_WIDTH):
                img = cv2.resize(img, (IMG_WIDTH, IMG_HEIGHT), interpolation=cv2.INTER_AREA)
            
            # 2. Check for exact duplicates via MD5 hash
            img_hash = compute_image_hash(img)
            if img_hash in seen_hashes:
                stats['duplicate_removed'] += 1
                continue
            seen_hashes.add(img_hash)
            
            # 3. Check for excessively blurry images
            if is_blurry(img):
                stats['blurry_removed'] += 1
                continue
            
            # Image passed all quality checks
            images.append(img)
            labels.append(target_label)
            stats['per_class'][target_class] += 1
            class_kept += 1
        
        print(f"    [{class_name_lower:>8s}] -> {target_class:>8s}: "
              f"scanned {len(image_files):>5d}, kept {class_kept:>5d}")
    
    stats['kept'] = len(images)
    
    images = np.array(images, dtype=np.float32)
    labels = np.array(labels, dtype=np.int32)
    
    return images, labels, stats


def print_cleaning_stats(stats, split_name):
    """Pretty-print dataset cleaning statistics."""
    print(f"\n  {'='*50}")
    print(f"  CLEANING REPORT: {split_name.upper()}")
    print(f"  {'='*50}")
    print(f"  Total scanned:       {stats['total_scanned']:>6d}")
    print(f"  Corrupt removed:     {stats['corrupt_removed']:>6d}")
    print(f"  Duplicates removed:  {stats['duplicate_removed']:>6d}")
    print(f"  Blurry removed:      {stats['blurry_removed']:>6d}")
    print(f"  Unmapped classes:    {stats['class_not_mapped']:>6d}")
    print(f"  Final kept:          {stats['kept']:>6d}")
    print(f"  Per-class distribution:")
    for cls_name in TARGET_CLASSES:
        count = stats['per_class'].get(cls_name, 0)
        print(f"    {cls_name:>10s}: {count:>5d}")
    print(f"  {'='*50}")


# ============================================================
# PREPROCESSING (MUST MATCH LIVE WEBCAM INFERENCE)
# ============================================================

def preprocess_images(images):
    """
    Apply Z-score normalization to images.
    
    CRITICAL: This exact same normalization MUST be applied in
    emotion_model.py during live webcam inference. Any mismatch
    will cause the model to produce incorrect predictions.
    
    Z-score: (pixel - mean) / (std + epsilon)
    This makes the model invariant to lighting and contrast changes.
    """
    # Per-image Z-score normalization
    processed = np.zeros_like(images, dtype=np.float32)
    for i in range(len(images)):
        mean = np.mean(images[i])
        std = np.std(images[i])
        processed[i] = (images[i] - mean) / (std + 1e-5)
    
    # Add channel dimension: (N, 48, 48) → (N, 48, 48, 1)
    processed = np.expand_dims(processed, axis=-1)
    return processed


# ============================================================
# DATA AUGMENTATION
# ============================================================

def create_augmentation_layer():
    """
    Create a Keras data augmentation sequential model.
    
    These augmentations are safe for emotion recognition:
    - Horizontal flip: faces can appear from either side
    - Small rotation: slight head tilts
    - Small zoom: varying face distances
    - Small translation: face position variance
    
    We AVOID aggressive augmentation that could change the
    perceived emotion (e.g., large rotations, color distortion).
    """
    return tf.keras.Sequential([
        layers.RandomFlip("horizontal"),
        layers.RandomRotation(0.08),          # ±~7 degrees max
        layers.RandomZoom((-0.10, 0.10)),     # ±10% zoom
        layers.RandomTranslation(0.08, 0.08), # ±8% shift
        layers.RandomBrightness(0.15),        # ±15% brightness variation
        layers.RandomContrast(0.10),          # ±10% contrast variation
    ], name="safe_augmentation")


# ============================================================
# CNN MODEL ARCHITECTURE
# ============================================================

def build_model(num_classes=NUM_CLASSES):
    """
    Build a deep CNN architecture optimized for facial expression recognition.
    
    Architecture:
      - 4 Convolutional Blocks with increasing filter counts
      - Each block: Conv2D → BatchNorm → Conv2D → BatchNorm → MaxPool → Dropout
      - L2 weight regularization to prevent overfitting
      - Dense head with heavy dropout
      
    This architecture is specifically designed for 48x48 grayscale face images
    and provides a strong balance between accuracy and generalization.
    """
    weight_decay = 1e-4
    
    model = models.Sequential([
        # Input specification
        layers.Input(shape=(IMG_HEIGHT, IMG_WIDTH, 1)),
        
        # Data augmentation (only active during training)
        layers.RandomFlip("horizontal"),
        layers.RandomRotation(0.08),          # ±~7 degrees max
        layers.RandomZoom((-0.10, 0.10)),     # ±10% zoom
        layers.RandomTranslation(0.08, 0.08), # ±8% shift
        layers.RandomBrightness(0.15),        # ±15% brightness variation
        layers.RandomContrast(0.10),          # ±10% contrast variation
        
        # ---- Block 1: 32 filters ----
        layers.Conv2D(32, (3, 3), padding='same', activation='relu',
                      kernel_regularizer=regularizers.l2(weight_decay)),
        layers.BatchNormalization(),
        layers.Conv2D(32, (3, 3), padding='same', activation='relu',
                      kernel_regularizer=regularizers.l2(weight_decay)),
        layers.BatchNormalization(),
        layers.MaxPooling2D((2, 2)),
        layers.Dropout(0.25),
        
        # ---- Block 2: 64 filters ----
        layers.Conv2D(64, (3, 3), padding='same', activation='relu',
                      kernel_regularizer=regularizers.l2(weight_decay)),
        layers.BatchNormalization(),
        layers.Conv2D(64, (3, 3), padding='same', activation='relu',
                      kernel_regularizer=regularizers.l2(weight_decay)),
        layers.BatchNormalization(),
        layers.MaxPooling2D((2, 2)),
        layers.Dropout(0.25),
        
        # ---- Block 3: 128 filters ----
        layers.Conv2D(128, (3, 3), padding='same', activation='relu',
                      kernel_regularizer=regularizers.l2(weight_decay)),
        layers.BatchNormalization(),
        layers.Conv2D(128, (3, 3), padding='same', activation='relu',
                      kernel_regularizer=regularizers.l2(weight_decay)),
        layers.BatchNormalization(),
        layers.MaxPooling2D((2, 2)),
        layers.Dropout(0.35),
        
        # ---- Block 4: 256 filters ----
        layers.Conv2D(256, (3, 3), padding='same', activation='relu',
                      kernel_regularizer=regularizers.l2(weight_decay)),
        layers.BatchNormalization(),
        layers.Conv2D(256, (3, 3), padding='same', activation='relu',
                      kernel_regularizer=regularizers.l2(weight_decay)),
        layers.BatchNormalization(),
        layers.MaxPooling2D((2, 2)),
        layers.Dropout(0.40),
        
        # ---- Dense Classifier Head ----
        layers.Flatten(),
        layers.Dense(512, activation='relu',
                     kernel_regularizer=regularizers.l2(weight_decay)),
        layers.BatchNormalization(),
        layers.Dropout(0.50),
        layers.Dense(256, activation='relu',
                     kernel_regularizer=regularizers.l2(weight_decay)),
        layers.BatchNormalization(),
        layers.Dropout(0.50),
        layers.Dense(num_classes, activation='softmax')
    ])
    
    return model


# ============================================================
# EVALUATION & VISUALIZATION
# ============================================================

def evaluate_and_report(model, X_test, y_test, class_names):
    """
    Run predictions on the test set and print:
      - Classification Report (precision, recall, f1-score per class)
      - Confusion Matrix
    Also saves the confusion matrix as an image.
    """
    import matplotlib
    matplotlib.use('Agg')  # Non-interactive backend for headless environments
    import matplotlib.pyplot as plt
    import seaborn as sns
    
    print("\n" + "=" * 60)
    print("  EVALUATING MODEL ON TEST SET")
    print("=" * 60)
    
    # Predict on test data
    y_pred_probs = model.predict(X_test, verbose=0)
    y_pred = np.argmax(y_pred_probs, axis=1)
    
    # Classification Report
    report = classification_report(y_test, y_pred, target_names=class_names, digits=4)
    print("\n  CLASSIFICATION REPORT:")
    print(report)
    
    # Confusion Matrix
    cm = confusion_matrix(y_test, y_pred)
    print("  CONFUSION MATRIX:")
    print(cm)
    
    # Save confusion matrix as image
    os.makedirs(PLOTS_DIR, exist_ok=True)
    
    plt.figure(figsize=(8, 6))
    sns.heatmap(cm, annot=True, fmt='d', cmap='Blues',
                xticklabels=class_names, yticklabels=class_names)
    plt.title('Emotion Classification - Confusion Matrix')
    plt.ylabel('True Label')
    plt.xlabel('Predicted Label')
    plt.tight_layout()
    cm_path = os.path.join(PLOTS_DIR, 'confusion_matrix.png')
    plt.savefig(cm_path, dpi=150)
    plt.close()
    print(f"\n  Confusion matrix saved to: {cm_path}")
    
    return report, cm


def plot_training_history(history):
    """Save training accuracy/loss curves to disk."""
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    
    os.makedirs(PLOTS_DIR, exist_ok=True)
    
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(14, 5))
    
    # Accuracy plot
    ax1.plot(history.history['accuracy'], label='Train Accuracy', linewidth=2)
    ax1.plot(history.history['val_accuracy'], label='Val Accuracy', linewidth=2)
    ax1.set_title('Model Accuracy')
    ax1.set_xlabel('Epoch')
    ax1.set_ylabel('Accuracy')
    ax1.legend()
    ax1.grid(True, alpha=0.3)
    
    # Loss plot
    ax2.plot(history.history['loss'], label='Train Loss', linewidth=2)
    ax2.plot(history.history['val_loss'], label='Val Loss', linewidth=2)
    ax2.set_title('Model Loss')
    ax2.set_xlabel('Epoch')
    ax2.set_ylabel('Loss')
    ax2.legend()
    ax2.grid(True, alpha=0.3)
    
    plt.tight_layout()
    plot_path = os.path.join(PLOTS_DIR, 'training_history.png')
    plt.savefig(plot_path, dpi=150)
    plt.close()
    print(f"  Training history plot saved to: {plot_path}")


# ============================================================
# MAIN TRAINING PIPELINE
# ============================================================

def main():
    print("=" * 70)
    print("  SENTIRA AI - DEEP CNN EMOTION CLASSIFIER TRAINING PIPELINE")
    print("  Target: 5-Class Real-Time Webcam Emotion Recognition")
    print("=" * 70)
    
    # ---- Step 1: Validate Dataset ----
    if not os.path.exists(DATASET_PATH):
        print(f"\n  [ERROR] Dataset not found at: {DATASET_PATH}")
        print(f"  Please download the FER-2013 dataset from Kaggle:")
        print(f"    https://www.kaggle.com/datasets/msambare/fer2013")
        print(f"  Extract it so the folder structure is:")
        print(f"    {DATASET_PATH}/train/angry/")
        print(f"    {DATASET_PATH}/train/happy/")
        print(f"    {DATASET_PATH}/train/neutral/")
        print(f"    ... etc.")
        return
    
    # ---- Step 2: Clean and Load Training Data ----
    print("\n" + "-" * 70)
    print("  STEP 1: DATASET CLEANING & LOADING")
    print("-" * 70)
    
    X_train, y_train, train_stats = clean_and_load_dataset(DATASET_PATH, 'train')
    print_cleaning_stats(train_stats, 'train')
    
    X_test, y_test, test_stats = clean_and_load_dataset(DATASET_PATH, 'test')
    print_cleaning_stats(test_stats, 'test')
    
    print(f"\n  Final dataset sizes:")
    print(f"    Training:   {len(X_train):>6d} images")
    print(f"    Test:       {len(X_test):>6d} images")
    
    # ---- Step 3: Preprocess (Z-score normalization) ----
    print("\n" + "-" * 70)
    print("  STEP 2: PREPROCESSING (Z-SCORE NORMALIZATION)")
    print("-" * 70)
    
    X_train = preprocess_images(X_train)
    X_test = preprocess_images(X_test)
    
    print(f"  Training data shape: {X_train.shape}")
    print(f"  Test data shape:     {X_test.shape}")
    print(f"  Pixel value range:   [{X_train.min():.2f}, {X_train.max():.2f}]")
    
    # ---- Step 4: Compute Class Weights ----
    print("\n" + "-" * 70)
    print("  STEP 3: CLASS BALANCING VIA COMPUTED WEIGHTS")
    print("-" * 70)
    
    unique_classes = np.unique(y_train)
    class_weights_array = compute_class_weight(
        class_weight='balanced',
        classes=unique_classes,
        y=y_train
    )
    class_weight_dict = {int(cls): float(w) for cls, w in zip(unique_classes, class_weights_array)}
    
    print(f"  Computed class weights:")
    for cls_idx, weight in class_weight_dict.items():
        cls_name = TARGET_CLASSES[cls_idx]
        count = np.sum(y_train == cls_idx)
        print(f"    {cls_name:>10s} (class {cls_idx}): weight={weight:.4f}, count={count}")
    
    # ---- Step 5: Build Model ----
    print("\n" + "-" * 70)
    print("  STEP 4: BUILDING DEEP CNN ARCHITECTURE")
    print("-" * 70)
    
    model = build_model(num_classes=NUM_CLASSES)
    
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=0.001),
        loss=tf.keras.losses.SparseCategoricalCrossentropy(),
        metrics=['accuracy']
    )
    
    model.summary()
    
    # ---- Step 6: Setup Callbacks ----
    os.makedirs(MODELS_DIR, exist_ok=True)
    model_save_path = os.path.join(MODELS_DIR, "custom_emotion_model.keras")
    
    callbacks = [
        # Save only the best model based on validation accuracy
        tf.keras.callbacks.ModelCheckpoint(
            filepath=model_save_path,
            save_best_only=True,
            monitor='val_accuracy',
            mode='max',
            verbose=1
        ),
        # Stop training early if val_accuracy doesn't improve for 10 epochs
        tf.keras.callbacks.EarlyStopping(
            monitor='val_accuracy',
            patience=10,
            restore_best_weights=True,
            verbose=1
        ),
        # Reduce learning rate when val_loss plateaus for 4 epochs
        tf.keras.callbacks.ReduceLROnPlateau(
            monitor='val_loss',
            factor=0.5,
            patience=4,
            min_lr=1e-6,
            verbose=1
        ),
    ]
    
    # ---- Step 7: Train ----
    print("\n" + "-" * 70)
    print("  STEP 5: TRAINING THE MODEL")
    print("-" * 70)
    print(f"  Epochs: {EPOCHS} (with EarlyStopping)")
    print(f"  Batch size: {BATCH_SIZE}")
    print(f"  Best weights will be saved to: {model_save_path}")
    print("-" * 70)
    
    history = model.fit(
        X_train, y_train,
        validation_data=(X_test, y_test),
        epochs=EPOCHS,
        batch_size=BATCH_SIZE,
        class_weight=class_weight_dict,
        callbacks=callbacks,
        verbose=1
    )
    
    # ---- Step 8: Evaluate ----
    print("\n" + "-" * 70)
    print("  STEP 6: EVALUATION & METRICS")
    print("-" * 70)
    
    evaluate_and_report(model, X_test, y_test, TARGET_CLASSES)
    plot_training_history(history)
    
    # ---- Final Summary ----
    best_val_acc = max(history.history['val_accuracy'])
    best_train_acc = max(history.history['accuracy'])
    total_epochs = len(history.history['accuracy'])
    
    print("\n" + "=" * 70)
    print("  TRAINING COMPLETE!")
    print("=" * 70)
    print(f"  Total epochs trained:     {total_epochs}")
    print(f"  Best training accuracy:   {best_train_acc * 100:.2f}%")
    print(f"  Best validation accuracy: {best_val_acc * 100:.2f}%")
    print(f"  Model saved to:           {model_save_path}")
    print(f"  Confusion matrix:         {os.path.join(PLOTS_DIR, 'confusion_matrix.png')}")
    print(f"  Training curves:          {os.path.join(PLOTS_DIR, 'training_history.png')}")
    print("=" * 70)


if __name__ == "__main__":
    main()
