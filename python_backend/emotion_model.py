"""
=============================================================================
  SENTIRA AI - EMOTION CLASSIFIER & INFERENCE ENGINE
=============================================================================
  This module provides the EmotionClassifier class for real-time inference
  and the resolve_tutoring_state function for landmark-based validation.
  
  Model Priority:
    1. Custom trained 5-class CNN model (custom_emotion_model.h5)
    2. Microsoft FER+ ONNX model (emotion-ferplus-8.onnx) 
    3. DeepFace fallback
    
  CRITICAL: The preprocessing here (grayscale, resize, z-score normalization)
  MUST be identical to what is used in train_custom_model.py during training.
  Any mismatch will cause the model to produce incorrect predictions.
  
  Target Emotions (5 classes, alphabetical order):
    0: Angry
    1: Happy
    2: Neutral
    3: Sad
    4: Surprise
=============================================================================
"""

import os
import sys
import cv2
import numpy as np

if sys.platform.startswith('win'):
    try:
        sys.stdout.reconfigure(encoding='utf-8')
        sys.stderr.reconfigure(encoding='utf-8')
    except Exception:
        pass

from deepface import DeepFace

# Load OpenCV face detector Haar Cascade (retained for compatibility)
face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')

# 5 target emotion labels (must match training label order exactly)
TARGET_LABELS = ['Angry', 'Happy', 'Neutral', 'Sad', 'Surprise']


class EmotionClassifier:
    def __init__(self):
        """
        Initializes the EmotionClassifier using the pre-trained DeepFace engine.
        No custom CNN or ONNX weights are loaded.
        """
        print("=" * 60)
        print("INITIALIZING PRE-TRAINED DEEPFACE EMOTION DETECTOR")
        print("=" * 60)
        try:
            # Warm up the DeepFace model using a dummy image to trigger downloads/caching on startup
            dummy_img = np.zeros((100, 100, 3), dtype=np.uint8)
            DeepFace.analyze(img_path=dummy_img, actions=['emotion'], enforce_detection=False)
            print("DeepFace model loaded and warmed up successfully!")
        except Exception as e:
            safe_e = str(e).encode('ascii', 'ignore').decode('ascii')
            print(f"DeepFace initialization warmup warning: {safe_e}")

    def predict(self, face_gray):
        """
        Run model inference on a grayscale or BGR face crop using DeepFace.
        
        Returns a dict with 5 target emotions and their probabilities,
        summing to 1.0:
          {'Angry': 0.1, 'Happy': 0.2, 'Neutral': 0.5, 'Sad': 0.1, 'Surprise': 0.1}
        """
        if len(face_gray.shape) == 2:
            face_bgr = cv2.cvtColor(face_gray, cv2.COLOR_GRAY2BGR)
        else:
            face_bgr = face_gray

        try:
            # Perform facial emotion analysis using DeepFace
            res = DeepFace.analyze(img_path=face_bgr, actions=['emotion'], enforce_detection=False)
            if isinstance(res, list):
                res = res[0]
            raw = res.get('emotion', {})
            
            # Map DeepFace raw emotions into our 5-class target dictionary structure
            mapped_probs = {
                'Neutral': float(raw.get('neutral', 0.0)) / 100.0,
                'Happy': float(raw.get('happy', 0.0)) / 100.0,
                'Surprise': float(raw.get('surprise', 0.0)) / 100.0,
                'Sad': (float(raw.get('sad', 0.0)) + float(raw.get('fear', 0.0))) / 100.0,
                'Angry': (float(raw.get('angry', 0.0)) + float(raw.get('disgust', 0.0))) / 100.0
            }
            
            # Normalize to sum up to 1.0
            total = sum(mapped_probs.values())
            if total > 0:
                for k in mapped_probs:
                    mapped_probs[k] /= total
            return mapped_probs
        except Exception as e:
            print(f"DeepFace inference failed: {e}")
            # Safe baseline fallback
            return {'Neutral': 1.0, 'Happy': 0.0, 'Sad': 0.0, 'Angry': 0.0, 'Surprise': 0.0}


def resolve_tutoring_state(cnn_probs, smile_metric, brow_dist, eye_openness, mouth_open,
                           ear=0.25, smile_curvature=0.0, cheek_lifting=0.0,
                           eye_cheek_compression=0.0, head_pitch=0.0, head_yaw=0.0, head_roll=0.0):
    """
    Fuses deep-learning CNN probabilities with client-side facial landmark
    biometric ratios to resolve all 9 premium tutoring states.
    
    Returns: (emotion_label, confidence, sadness_confidence, emotion_breakdown)
    
    Output emotions are strictly from: Neutral, Focused, Tired, Confused, Frustrated, Happy, Sad, Angry, Surprised
    """
    # Read CNN probabilities
    happy_prob = cnn_probs.get('Happy', 0.0)
    sad_prob = cnn_probs.get('Sad', 0.0)
    neutral_prob = cnn_probs.get('Neutral', 0.0)
    angry_prob = cnn_probs.get('Angry', 0.0)
    surprise_prob = cnn_probs.get('Surprise', 0.0)
    
    # ---- Landmark-Based Indicators ----
    is_smiling = (
        smile_metric > 0.015 
        or (smile_curvature > 0.08 and cheek_lifting > 0.05)
    )
    is_frowning = smile_metric < -0.002
    is_brows_narrowed = brow_dist < 0.145
    is_surprised_geometry = eye_openness > 0.020 and mouth_open > 0.025
    
    # Fatigue checks
    is_yawning = mouth_open > 0.040 and not is_smiling
    is_eyes_drooping = ear < 0.22 or eye_openness < 0.011
    
    # Head angle stability checks
    yaw_val = abs(head_yaw)
    pitch_val = abs(head_pitch)
    roll_val = abs(head_roll) # in radians (6 degrees is approx 0.105 rad)
    
    is_head_upright = yaw_val < 0.08 and pitch_val < 0.08 and roll_val < 0.105
    is_head_tilted = yaw_val >= 0.08 or pitch_val >= 0.08 or roll_val >= 0.105

    # Initialize scores for all 9 emotions
    scores = {
        'Neutral': neutral_prob,
        'Focused': 0.0,
        'Tired': 0.0,
        'Confused': 0.0,
        'Frustrated': 0.0,
        'Happy': happy_prob,
        'Sad': sad_prob,
        'Angry': angry_prob,
        'Surprised': surprise_prob
    }

    # ---- Soft Correction Adjustments & Multimodal Routing ----
    
    # 1. Happy Routing
    if is_smiling:
        scores['Happy'] += 0.40 + (smile_metric * 5.0)
        scores['Neutral'] *= 0.3
        scores['Sad'] *= 0.05
        scores['Angry'] *= 0.05
        scores['Frustrated'] *= 0.05
    else:
        scores['Happy'] *= 0.1 # Suppress happy if not smiling

    # 2. Sad Routing
    if is_frowning:
        scores['Sad'] += 0.35 + abs(smile_metric) * 10.0
        scores['Neutral'] *= 0.3
        scores['Happy'] = 0.0
        scores['Focused'] *= 0.3
    
    # 3. Angry Routing
    if is_brows_narrowed and not is_smiling:
        # Narrowed brows + frown is usually angry or frustrated
        if smile_metric < -0.005:
            scores['Angry'] += 0.30
        else:
            scores['Angry'] += 0.15
        scores['Neutral'] *= 0.3
        scores['Focused'] *= 0.2
        scores['Happy'] = 0.0

    # 4. Surprised Routing
    if is_surprised_geometry:
        scores['Surprised'] += 0.45
        scores['Neutral'] *= 0.3
        scores['Focused'] *= 0.2
        scores['Happy'] *= 0.8
        scores['Sad'] *= 0.1

    # 5. Tired Routing
    if is_yawning or is_eyes_drooping:
        yawn_boost = 0.60 if is_yawning else 0.0
        droop_boost = 0.45 if is_eyes_drooping else 0.0
        scores['Tired'] += max(yawn_boost, droop_boost) + (sad_prob + neutral_prob) * 0.3
        scores['Focused'] *= 0.1
        scores['Neutral'] *= 0.2
        scores['Happy'] *= 0.1

    # 6. Frustrated Routing
    if is_brows_narrowed and smile_metric < -0.002 and not is_smiling:
        # narrow brows and a frown = highly frustrated
        scores['Frustrated'] += 0.50 + angry_prob * 0.4 + sad_prob * 0.2
        scores['Neutral'] *= 0.2
        scores['Focused'] *= 0.1
        scores['Happy'] = 0.0

    # 7. Confused Routing
    if (0.145 <= brow_dist < 0.168 and -0.005 <= smile_metric < 0.010) or (is_head_tilted and not is_smiling and not is_yawning):
        scores['Confused'] += 0.40 + sad_prob * 0.2 + neutral_prob * 0.2
        scores['Neutral'] *= 0.4
        scores['Focused'] *= 0.4
        scores['Happy'] *= 0.2

    # 8. Focused Routing
    # Straight, direct gaze, stable head posture, low mouth movement, and alert eyes
    if is_head_upright and ear >= 0.25 and ear <= 0.32 and eye_openness >= 0.013 and eye_openness <= 0.020 and mouth_open < 0.015 and not is_smiling and not is_frowning:
        scores['Focused'] += 0.45 + neutral_prob * 0.5
        scores['Tired'] *= 0.1
        scores['Confused'] *= 0.2
        scores['Neutral'] *= 0.4

    # ---- Re-normalize scores to sum to 1.0 ----
    for k in scores:
        scores[k] = max(0.0, scores[k])
    
    total = sum(scores.values())
    if total > 0:
        for k in scores:
            scores[k] /= total
    else:
        scores['Neutral'] = 1.0

    resolved_emotion = max(scores, key=scores.get)
    confidence = scores[resolved_emotion]
    
    # Backwards compatible breakdown structure extending all 9 classes
    emotion_breakdown = {
        'happy_score': scores['Happy'],
        'sadness_score': scores['Sad'],
        'neutral_score': scores['Neutral'],
        'angry_score': scores['Angry'],
        'surprise_score': scores['Surprised'],
        'focused_score': scores['Focused'],
        'tired_score': scores['Tired'],
        'confused_score': scores['Confused'],
        'frustrated_score': scores['Frustrated']
    }
    
    return resolved_emotion, confidence, scores['Sad'], emotion_breakdown
