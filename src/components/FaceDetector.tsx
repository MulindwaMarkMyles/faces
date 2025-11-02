import { useEffect, useRef, useState } from 'react';
import * as faceapi from 'face-api.js';
import { apiService, type VerificationResponse } from '../utils/api';
import './FaceDetector.css';

const FaceDetector = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isModelLoaded, setIsModelLoaded] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [detectionStatus, setDetectionStatus] = useState<'idle' | 'detecting' | 'face-found'>('idle');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [lastDetectionTime, setLastDetectionTime] = useState<number>(0);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationResult, setVerificationResult] = useState<VerificationResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [useQuickVerify, setUseQuickVerify] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [verificationStep, setVerificationStep] = useState<'idle' | 'starting' | 'processing' | 'complete'>('idle');
  const detectionIntervalRef = useRef<number | null>(null);

  // Load face detection models
  useEffect(() => {
    const loadModels = async () => {
      try {
        const MODEL_URL = '/models';
        
        // Load the required models
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);
        
        setIsModelLoaded(true);
        console.log('Face detection models loaded successfully');
      } catch (error) {
        console.error('Error loading models:', error);
        alert('Error loading face detection models. Please refresh the page.');
      }
    };

    loadModels();
  }, []);

  // Start camera
  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user'
        }
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
        setIsCameraActive(true);
        setDetectionStatus('detecting');
      }
    } catch (error) {
      console.error('Error accessing camera:', error);
      alert('Unable to access camera. Please grant camera permissions.');
    }
  };

  // Stop camera
  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
      setIsCameraActive(false);
      setDetectionStatus('idle');
      
      if (detectionIntervalRef.current) {
        cancelAnimationFrame(detectionIntervalRef.current);
      }
    }
  };

  // Capture face image
  const captureFaceImage = async () => {
    if (videoRef.current && canvasRef.current && !isVerifying && !isProcessing) {
      setIsProcessing(true);
      setVerificationStep('starting');
      const video = videoRef.current;
      
      // Create a temporary canvas for capturing
      const captureCanvas = document.createElement('canvas');
      captureCanvas.width = video.videoWidth;
      captureCanvas.height = video.videoHeight;
      const ctx = captureCanvas.getContext('2d');
      
      if (ctx) {
        ctx.drawImage(video, 0, 0);
        const imageData = captureCanvas.toDataURL('image/jpeg', 0.9);
        setCapturedImage(imageData);
        setIsVerifying(true);
        setDetectionStatus('face-found');
        setErrorMessage(null);
        
        try {
          // Update step to processing
          setVerificationStep('processing');
          
          // Send to backend for verification
          const result = await apiService.verifyFace(imageData, useQuickVerify);
          setVerificationResult(result);
          setVerificationStep('complete');
          
          console.log('✅ Verification result:', result);
          
          // Keep result visible for 5 seconds
          setTimeout(() => {
            setVerificationResult(null);
            setCapturedImage(null);
            setDetectionStatus('detecting');
            setIsProcessing(false);
            setVerificationStep('idle');
          }, 5000);
        } catch (error) {
          console.error('❌ Verification error:', error);
          const errorMsg = error instanceof Error ? error.message : 'Verification failed. Please try again.';
          setErrorMessage(errorMsg);
          setVerificationStep('idle');
          
          // Clear error after 5 seconds
          setTimeout(() => {
            setErrorMessage(null);
            setCapturedImage(null);
            setDetectionStatus('detecting');
            setIsProcessing(false);
          }, 5000);
        } finally {
          setIsVerifying(false);
        }
      }
    }
  };

  // Detect faces continuously
  useEffect(() => {
    if (!isModelLoaded || !isCameraActive || !videoRef.current || isProcessing) return;

    const detectFaces = async () => {
      if (videoRef.current && canvasRef.current && videoRef.current.readyState === 4 && !isProcessing) {
        const video = videoRef.current;
        const canvas = canvasRef.current;

        // Match canvas dimensions to video
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        // Detect faces with landmarks
        const detections = await faceapi
          .detectAllFaces(video, new faceapi.TinyFaceDetectorOptions())
          .withFaceLandmarks();

        // Clear previous drawings
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }

        // Draw detections
        const resizedDetections = faceapi.resizeResults(detections, {
          width: video.videoWidth,
          height: video.videoHeight,
        });

        // Draw face detection boxes and landmarks
        faceapi.draw.drawDetections(canvas, resizedDetections);
        faceapi.draw.drawFaceLandmarks(canvas, resizedDetections);

        // If face is detected and enough time has passed since last capture
        const currentTime = Date.now();
        if (detections.length > 0 && currentTime - lastDetectionTime > 3000 && !isVerifying && !isProcessing) {
          console.log(`Detected ${detections.length} face(s)`);
          captureFaceImage();
          setLastDetectionTime(currentTime);
          return; // Stop detection loop until processing is complete
        }
      }

      // Continue detection loop
      detectionIntervalRef.current = requestAnimationFrame(detectFaces);
    };

    detectFaces();

    return () => {
      if (detectionIntervalRef.current) {
        cancelAnimationFrame(detectionIntervalRef.current);
      }
    };
  }, [isModelLoaded, isCameraActive, lastDetectionTime, isVerifying, isProcessing]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  return (
    <div className="face-detector-container">
      <h1>Face Detection Access Control</h1>
      
      <div className="status-bar">
        <div className={`status-indicator ${detectionStatus}`}>
          {!isModelLoaded && '⏳ Loading models...'}
          {isModelLoaded && !isCameraActive && '⚪ Camera inactive'}
          {isModelLoaded && isCameraActive && detectionStatus === 'detecting' && '🔍 Scanning for faces...'}
          {detectionStatus === 'face-found' && verificationStep === 'starting' && '📤 Starting verification...'}
          {detectionStatus === 'face-found' && verificationStep === 'processing' && '⏳ Processing face verification...'}
          {detectionStatus === 'face-found' && verificationStep === 'complete' && '✅ Verification complete!'}
        </div>
      </div>

      <div className="video-container">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="video-feed"
        />
        <canvas ref={canvasRef} className="detection-canvas" />
        
        {isVerifying && (
          <div className="verification-overlay">
            <div className="spinner"></div>
            <div className="verification-steps">
              {verificationStep === 'starting' && <p>🚀 Starting verification task...</p>}
              {verificationStep === 'processing' && (
                <>
                  <p>🔍 Processing face verification...</p>
                  <small>This may take a few seconds</small>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="controls">
        <div className="verification-mode">
          <label>
            <input
              type="checkbox"
              checked={!useQuickVerify}
              onChange={(e) => setUseQuickVerify(!e.target.checked)}
              disabled={isCameraActive}
            />
            Full Verification (slower, all matches)
          </label>
        </div>
        
        {!isCameraActive ? (
          <button
            onClick={startCamera}
            disabled={!isModelLoaded}
            className="btn btn-primary"
          >
            {isModelLoaded ? '📹 Start Camera' : 'Loading Models...'}
          </button>
        ) : (
          <button onClick={stopCamera} className="btn btn-danger">
            🛑 Stop Camera
          </button>
        )}
      </div>

      {errorMessage && (
        <div className="error-message">
          <h3>⚠️ Error</h3>
          <p>{errorMessage}</p>
          <small>Check console for more details</small>
        </div>
      )}

      {verificationResult && (
        <div className={`verification-result ${verificationResult.match_found ? 'success' : 'failure'}`}>
          {verificationResult.match_found && verificationResult.best_match ? (
            <>
              <h3>✅ Access Granted</h3>
              <p><strong>Name:</strong> {verificationResult.best_match.first_name} {verificationResult.best_match.last_name}</p>
              <p><strong>Email:</strong> {verificationResult.best_match.email}</p>
              <p><strong>Similarity:</strong> {verificationResult.best_match.similarity.toFixed(2)}%</p>
              <p><strong>Person ID:</strong> {verificationResult.best_match.id}</p>
              {verificationResult.total_persons_checked && (
                <p><strong>Persons Checked:</strong> {verificationResult.total_persons_checked}</p>
              )}
              <p className="processing-time">Processing time: {verificationResult.processing_time.toFixed(2)}s</p>
            </>
          ) : (
            <>
              <h3>❌ Access Denied</h3>
              <p>No matching face found in the database</p>
              {verificationResult.total_persons_checked && (
                <p><strong>Persons Checked:</strong> {verificationResult.total_persons_checked}</p>
              )}
              <p className="processing-time">Processing time: {verificationResult.processing_time.toFixed(2)}s</p>
            </>
          )}
        </div>
      )}

      {capturedImage && !verificationResult && !errorMessage && (
        <div className="captured-preview">
          <h3>
            {verificationStep === 'starting' && '🚀 Starting verification...'}
            {verificationStep === 'processing' && '🔍 Processing captured face...'}
            {verificationStep === 'complete' && '✅ Verification complete!'}
          </h3>
          <img src={capturedImage} alt="Captured face" />
        </div>
      )}

      <div className="info-panel">
        <h3>ℹ️ How it works:</h3>
        <ul>
          <li>The camera continuously scans for faces</li>
          <li>When a face is detected, it's automatically captured</li>
          <li>The image is sent to the backend for verification</li>
          <li>Faces are captured every 3 seconds to avoid spam</li>
          <li>Quick mode: Stops at first match (~0.5-2s)</li>
          <li>Full mode: Checks all persons, returns best match (~2-5s)</li>
        </ul>
      </div>
    </div>
  );
};

export default FaceDetector;
