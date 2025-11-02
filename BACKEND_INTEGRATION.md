# Backend Integration Template

Quick copy-paste templates for integrating with your backend API.

## 🔧 Environment Setup

1. Create `.env` file (copy from `.env.example`):
```bash
cp .env.example .env
```

2. Add your API URL:
```env
VITE_API_URL=http://localhost:3000/api
```

## 🚀 Quick Integration (3 Steps)

### Step 1: Update API Service

Edit `src/utils/api.ts` and uncomment the real implementation:

```typescript
async submitFaceForAccess(imageData: string): Promise<AccessResponse> {
  try {
    const response = await fetch(`${this.baseUrl}/access/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        image: imageData,
        timestamp: new Date().toISOString(),
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data: AccessResponse = await response.json();
    return data;
  } catch (error) {
    console.error('Error submitting face:', error);
    throw error;
  }
}
```

### Step 2: Update FaceDetector Component

Edit `src/components/FaceDetector.tsx`:

```typescript
// Add import at the top
import { apiService } from '../utils/api';

// Replace the sendToBackend function
const sendToBackend = async (imageData: string) => {
  try {
    const result = await apiService.submitFaceForAccess(imageData);
    
    if (result.accessGranted) {
      console.log('✅ Access granted for user:', result.userId);
      // TODO: Show success message to user
      // TODO: Trigger door unlock, etc.
    } else {
      console.log('❌ Access denied:', result.message);
      // TODO: Show error message
    }
  } catch (error) {
    console.error('Error verifying access:', error);
    // TODO: Show error message
  }
};
```

### Step 3: Test

1. Start your backend server
2. Refresh the React app
3. Capture a face and check the network tab

## 📡 Backend API Examples

### Node.js/Express Example

```javascript
// routes/access.js
const express = require('express');
const router = express.Router();

router.post('/verify', async (req, res) => {
  try {
    const { image, timestamp } = req.body;
    
    // TODO: Process image (face recognition, database lookup, etc.)
    // For now, just accept all requests
    
    res.json({
      success: true,
      accessGranted: true,
      message: 'Access granted',
      userId: 'user123',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      accessGranted: false,
      message: error.message
    });
  }
});

module.exports = router;
```

### Python/Flask Example

```python
# app.py
from flask import Flask, request, jsonify
from flask_cors import CORS
from datetime import datetime

app = Flask(__name__)
CORS(app)  # Enable CORS

@app.route('/api/access/verify', methods=['POST'])
def verify_access():
    try:
        data = request.get_json()
        image = data.get('image')
        timestamp = data.get('timestamp')
        
        # TODO: Process image (face recognition, database lookup, etc.)
        # For now, just accept all requests
        
        return jsonify({
            'success': True,
            'accessGranted': True,
            'message': 'Access granted',
            'userId': 'user123',
            'timestamp': datetime.now().isoformat()
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'accessGranted': False,
            'message': str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, port=3000)
```

### Python/FastAPI Example

```python
# main.py
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from datetime import datetime

app = FastAPI()

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class FaceData(BaseModel):
    image: str
    timestamp: str

class AccessResponse(BaseModel):
    success: bool
    accessGranted: bool
    message: str
    userId: str | None = None
    timestamp: str

@app.post("/api/access/verify", response_model=AccessResponse)
async def verify_access(data: FaceData):
    # TODO: Process image (face recognition, database lookup, etc.)
    # For now, just accept all requests
    
    return AccessResponse(
        success=True,
        accessGranted=True,
        message="Access granted",
        userId="user123",
        timestamp=datetime.now().isoformat()
    )
```

## 🔐 Adding Authentication

If your API requires authentication:

```typescript
// src/utils/api.ts
async submitFaceForAccess(imageData: string): Promise<AccessResponse> {
  const token = localStorage.getItem('authToken'); // or your auth method
  
  const response = await fetch(`${this.baseUrl}/access/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify({
      image: imageData,
      timestamp: new Date().toISOString(),
    }),
  });
  // ... rest of the code
}
```

## 🗄️ Database Schema Example

Example MongoDB/Mongoose schema:

```javascript
const accessLogSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: false
  },
  imageData: {
    type: String,
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  accessGranted: {
    type: Boolean,
    required: true
  },
  location: {
    type: String,
    default: 'main-entrance'
  },
  confidence: {
    type: Number,
    min: 0,
    max: 1
  }
});

module.exports = mongoose.model('AccessLog', accessLogSchema);
```

## 🧪 Testing with curl

Test your backend endpoint:

```bash
# Test endpoint
curl -X POST http://localhost:3000/api/access/verify \
  -H "Content-Type: application/json" \
  -d '{
    "image": "data:image/jpeg;base64,test",
    "timestamp": "2025-10-30T12:00:00.000Z"
  }'
```

## 📊 Monitoring & Logging

Add to your backend:

```javascript
// Log all access attempts
router.post('/verify', async (req, res) => {
  const { image, timestamp } = req.body;
  
  // Log the attempt
  console.log(`[${timestamp}] Access verification requested`);
  
  // Save to database
  await AccessLog.create({
    imageData: image,
    timestamp: new Date(timestamp),
    accessGranted: true, // or false based on verification
  });
  
  // Send response
  res.json({ success: true, accessGranted: true });
});
```

## 🚦 CORS Configuration

If you get CORS errors:

**Express:**
```javascript
const cors = require('cors');
app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true
}));
```

**Flask:**
```python
from flask_cors import CORS
CORS(app, origins=['http://localhost:5173'])
```

## 🎯 Next Features to Implement

1. **Face Recognition** - Match against known faces
2. **User Management** - Register and manage users
3. **Access Control** - Define who can access what
4. **Logging** - Store all access attempts
5. **Notifications** - Alert on unauthorized access
6. **Analytics** - Track access patterns
7. **Multiple Cameras** - Support multiple devices

## 📝 Checklist

- [ ] Backend API running
- [ ] CORS configured
- [ ] API URL in .env file
- [ ] API service updated
- [ ] FaceDetector using API service
- [ ] Database connected (if needed)
- [ ] Error handling implemented
- [ ] Logging working
- [ ] Tested with real face capture
- [ ] Production deployment planned

---

Need help? Check the console for detailed error messages!
