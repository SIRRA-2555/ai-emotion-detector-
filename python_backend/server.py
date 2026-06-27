"""
=============================================================================
  SENTIRA AI - EMOTION RECOGNITION FASTAPI SERVER
=============================================================================
  This server receives webcam frames from the React frontend, runs emotion
  classification, and returns stable predictions.
  
  Key features:
    - Adaptive face detection with histogram equalization
    - Multi-scale Haar Cascade fallback sweeps
    - Last-known face coordinate tracking (prevents crop corruption)
    - 10-frame rolling average probability smoothing
    - 45% confidence threshold state freezing (prevents flickering)
=============================================================================
"""

import sys
if sys.platform.startswith('win'):
    try:
        sys.stdout.reconfigure(encoding='utf-8')
        sys.stderr.reconfigure(encoding='utf-8')
    except Exception:
        pass

import base64
import numpy as np
import cv2
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from emotion_model import EmotionClassifier, resolve_tutoring_state, face_cascade

app = FastAPI(title="Sentira AI Tutor - Deep Learning CV Emotion Server")

# Allow CORS requests from React dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---- Initialize Model & State ----
print("Starting up Deep Learning Emotion Recognition Server...")
from collections import deque

classifier = EmotionClassifier()

# Rolling prediction history for temporal smoothing (10-frame window)
predictions_history = deque(maxlen=10)

# Last successfully detected face coordinates for tracking fallback
last_face_coords = None

# Last stable prediction above confidence threshold (prevents flickering)
last_stable_emotion = "Neutral"
last_stable_confidence = 76

# Confidence threshold: predictions below this are frozen to last stable state
CONFIDENCE_THRESHOLD = 45  # 45%


class FramePayload(BaseModel):
    image: str
    smile_metric: float
    brow_dist: float
    eye_openness: float
    mouth_open: float
    ear: float = 0.25
    smile_curvature: float = 0.0
    cheek_lifting: float = 0.0
    eye_cheek_compression: float = 0.0
    head_pitch: float = 0.0
    head_yaw: float = 0.0
    head_roll: float = 0.0
    face_box: dict = None


def decode_base64_image(base64_string: str) -> np.ndarray:
    """Decodes a base64 encoded image string into an OpenCV image array (BGR)."""
    try:
        if "," in base64_string:
            base64_string = base64_string.split(",")[1]
        image_bytes = base64.b64decode(base64_string)
        np_arr = np.frombuffer(image_bytes, np.uint8)
        image = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        return image
    except Exception as e:
        raise ValueError(f"Failed to decode base64 image: {str(e)}")


@app.post("/analyze-frame")
async def analyze_frame(payload: FramePayload):
    global last_face_coords, last_stable_emotion, last_stable_confidence
    try:
        # 1. Decode base64 frame from payload
        image = decode_base64_image(payload.image)
        if image is None:
            raise HTTPException(status_code=400, detail="Decoded image is empty.")

        # Convert to grayscale for face detection
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        
        # Apply histogram equalization to handle poor/uneven lighting
        equalized = cv2.equalizeHist(gray)
        
        face_detected = False
        face_coords = None

        if payload.face_box is not None and "xMin" in payload.face_box:
            # Crop using highly accurate frontend MediaPipe coordinates
            h_img, w_img = gray.shape
            x1 = int(max(0, payload.face_box["xMin"] * w_img))
            y1 = int(max(0, payload.face_box["yMin"] * h_img))
            x2 = int(min(w_img, payload.face_box["xMax"] * w_img))
            y2 = int(min(h_img, payload.face_box["yMax"] * h_img))
            
            # Ensure the crop is valid and has size
            if (x2 - x1) > 10 and (y2 - y1) > 10:
                face_gray = equalized[y1:y2, x1:x2]
                face_detected = True
                face_coords = {"x": x1, "y": y1, "width": x2 - x1, "height": y2 - y1}
                # Cache coordinates for tracking fallback
                last_face_coords = (x1, y1, x2 - x1, y2 - y1)

        if not face_detected:
            # ---- Adaptive Multi-Scale Face Detection ----
            # Primary sweep: standard parameters
            faces = face_cascade.detectMultiScale(
                equalized, scaleFactor=1.1, minNeighbors=5, minSize=(30, 30)
            )
            
            # Secondary sweep: lenient parameters if primary fails
            if len(faces) == 0:
                faces = face_cascade.detectMultiScale(
                    equalized, scaleFactor=1.05, minNeighbors=3, minSize=(25, 25)
                )

            if len(faces) > 0:
                # Face found: use the largest detected face
                x, y, w, h = max(faces, key=lambda f: f[2] * f[3])
                face_gray = equalized[y:y+h, x:x+w]
                face_detected = True
                face_coords = {"x": int(x), "y": int(y), "width": int(w), "height": int(h)}
                # Cache coordinates for tracking fallback
                last_face_coords = (x, y, w, h)
                
            elif last_face_coords is not None:
                # Face tracking fallback: use last known face position
                # This prevents background crop corruption during brief detection gaps
                x, y, w, h = last_face_coords
                h_img, w_img = gray.shape
                x1 = max(0, min(x, w_img - 10))
                y1 = max(0, min(y, h_img - 10))
                x2 = max(10, min(x + w, w_img))
                y2 = max(10, min(y + h, h_img))
                face_gray = equalized[y1:y2, x1:x2]
                face_detected = True
                face_coords = {"x": int(x1), "y": int(y1), "width": int(x2 - x1), "height": int(y2 - y1)}
            else:
                # Final fallback: center-crop 75% of the frame
                h_img, w_img = gray.shape
                size = min(h_img, w_img)
                cx, cy = w_img // 2, h_img // 2
                r = int(size * 0.375)
                x1, y1 = max(0, cx - r), max(0, cy - r)
                x2, y2 = min(w_img, cx + r), min(h_img, cy + r)
                face_gray = equalized[y1:y2, x1:x2]
                face_coords = {"x": int(x1), "y": int(y1), "width": int(x2 - x1), "height": int(y2 - y1)}

        # 2. Run CNN inference on the cropped face
        cnn_probs = classifier.predict(face_gray)
        
        # 3. Store in rolling history for temporal smoothing
        predictions_history.append({
            "cnn_probs": cnn_probs,
            "smile_metric": payload.smile_metric,
            "brow_dist": payload.brow_dist,
            "eye_openness": payload.eye_openness,
            "mouth_open": payload.mouth_open,
            "ear": payload.ear,
            "smile_curvature": payload.smile_curvature,
            "cheek_lifting": payload.cheek_lifting,
            "eye_cheek_compression": payload.eye_cheek_compression,
            "head_pitch": payload.head_pitch,
            "head_yaw": payload.head_yaw,
            "head_roll": payload.head_roll
        })

        # 4. Calculate rolling averages across the history window
        avg_cnn = {k: 0.0 for k in cnn_probs.keys()}
        avg_smile = 0.0
        avg_brow = 0.0
        avg_eye = 0.0
        avg_mouth = 0.0
        avg_ear = 0.0
        avg_smile_curve = 0.0
        avg_cheek_lift = 0.0
        avg_eye_cheek_comp = 0.0
        avg_pitch = 0.0
        avg_yaw = 0.0
        avg_roll = 0.0

        n = len(predictions_history)
        for item in predictions_history:
            for k in avg_cnn.keys():
                avg_cnn[k] += item["cnn_probs"].get(k, 0.0)
            avg_smile += item["smile_metric"]
            avg_brow += item["brow_dist"]
            avg_eye += item["eye_openness"]
            avg_mouth += item["mouth_open"]
            avg_ear += item.get("ear", 0.25)
            avg_smile_curve += item.get("smile_curvature", 0.0)
            avg_cheek_lift += item.get("cheek_lifting", 0.0)
            avg_eye_cheek_comp += item.get("eye_cheek_compression", 0.0)
            avg_pitch += item.get("head_pitch", 0.0)
            avg_yaw += item.get("head_yaw", 0.0)
            avg_roll += item.get("head_roll", 0.0)

        for k in avg_cnn.keys():
            avg_cnn[k] /= n
        avg_smile /= n
        avg_brow /= n
        avg_eye /= n
        avg_mouth /= n
        avg_ear /= n
        avg_smile_curve /= n
        avg_cheek_lift /= n
        avg_eye_cheek_comp /= n
        avg_pitch /= n
        avg_yaw /= n
        avg_roll /= n

        # 5. Fuse smoothed CNN probabilities with landmark biometrics
        resolved_emotion, confidence, sadness_confidence, emotion_breakdown = resolve_tutoring_state(
            cnn_probs=avg_cnn,
            smile_metric=avg_smile,
            brow_dist=avg_brow,
            eye_openness=avg_eye,
            mouth_open=avg_mouth,
            ear=avg_ear,
            smile_curvature=avg_smile_curve,
            cheek_lifting=avg_cheek_lift,
            eye_cheek_compression=avg_eye_cheek_comp,
            head_pitch=avg_pitch,
            head_yaw=avg_yaw,
            head_roll=avg_roll
        )
        
        # 6. Confidence threshold & state freezing
        # Prevents rapid flickering by keeping the last stable prediction
        # when the current confidence is too low
        confidence_percent = round(confidence * 100)
        
        if confidence_percent >= CONFIDENCE_THRESHOLD:
            last_stable_emotion = resolved_emotion
            last_stable_confidence = confidence_percent
        else:
            # Freeze to last stable state
            resolved_emotion = last_stable_emotion
            confidence_percent = last_stable_confidence

        return {
            "success": True,
            "face_detected": face_detected,
            "face_coordinates": face_coords,
            "cnn_predictions": cnn_probs,
            "emotion": resolved_emotion,
            "confidence": confidence_percent,
            "sadness_confidence": sadness_confidence,
            "emotion_breakdown": emotion_breakdown,
            "smile_metric": payload.smile_metric,
            "brow_dist": payload.brow_dist,
            "eye_openness": payload.eye_openness,
            "mouth_open": payload.mouth_open,
            "ear": payload.ear
        }

    except Exception as e:
        print(f"Error analyzing frame: {e}")
        return {
            "success": False,
            "error": str(e),
            "emotion": last_stable_emotion,
            "confidence": last_stable_confidence,
            "sadness_confidence": 0.0,
            "emotion_breakdown": {}
        }


@app.get("/health")
async def health_check():
    """Health check endpoint showing active inference engine."""
    return {
        "status": "healthy",
        "model_loaded": classifier is not None,
        "engine": "DeepFace",
        "smoothing_window": predictions_history.maxlen,
        "confidence_threshold": CONFIDENCE_THRESHOLD
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
