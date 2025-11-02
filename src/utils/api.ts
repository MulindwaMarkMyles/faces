/**
 * API service for backend communication
 * Replace with your actual backend endpoints
 */

export interface AccessResponse {
  success: boolean;
  message: string;
  userId?: string;
  accessGranted?: boolean;
  timestamp?: string;
}

export interface FaceCaptureData {
  image: string; // base64 encoded image
  timestamp: string;
  deviceId?: string;
  location?: string;
}

export interface VerificationMatch {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  similarity: number;
}

export interface VerificationTaskResponse {
  success: boolean;
  task_id: string;
  message?: string;
  processing_time?: number;
  error?: string;
}

export interface VerificationStatusResponse {
  success: boolean;
  status: 'processing' | 'complete';
  match_found?: boolean;
  best_match?: VerificationMatch | null;
  person?: VerificationMatch;
  all_matches?: VerificationMatch[];
  total_matches?: number;
  total_persons_checked?: number;
  persons_checked?: number;
  error?: string;
}

export interface VerificationResponse {
  success: boolean;
  match_found: boolean;
  best_match?: VerificationMatch;
  processing_time: number;
  total_persons_checked?: number;
  error?: string;
}

const API_BASE_URL = 'http://192.168.1.78:8000';

class ApiService {
  private baseUrl: string;

  constructor() {
    // TODO: Replace with your actual API base URL
    this.baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';
  }

  /**
   * Send captured face image to backend for access management
   * @param imageData - Base64 encoded image data
   * @returns Promise with access response
   */
  async submitFaceForAccess(imageData: string): Promise<AccessResponse> {
    // DUMMY IMPLEMENTATION - Replace with actual API call
    console.log('📸 Submitting face for access verification...');
    console.log('Image data length:', imageData.length);

    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 500));

    // Dummy response
    const dummyResponse: AccessResponse = {
      success: true,
      message: 'Access granted',
      accessGranted: true,
      timestamp: new Date().toISOString(),
    };

    console.log('✅ Response from backend:', dummyResponse);
    return dummyResponse;

    // REAL IMPLEMENTATION - Uncomment when backend is ready
    /*
    try {
      const response = await fetch(`${this.baseUrl}/access/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // Add authentication headers if needed
          // 'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          image: imageData,
          timestamp: new Date().toISOString(),
          // Add any additional metadata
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
    */
  }

  /**
   * Log access attempt to backend
   * @param data - Face capture data
   */
  async logAccessAttempt(data: FaceCaptureData): Promise<void> {
    // DUMMY IMPLEMENTATION
    console.log('📝 Logging access attempt:', {
      timestamp: data.timestamp,
      imageSize: data.image.length,
    });

    // REAL IMPLEMENTATION - Uncomment when backend is ready
    /*
    try {
      await fetch(`${this.baseUrl}/access/log`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });
    } catch (error) {
      console.error('Error logging access attempt:', error);
    }
    */
  }

  /**
   * Get access history (for admin panel, etc.)
   */
  async getAccessHistory(limit: number = 50): Promise<any[]> {
    // DUMMY IMPLEMENTATION
    console.log('📚 Fetching access history...');
    return [];

    // REAL IMPLEMENTATION - Uncomment when backend is ready
    /*
    try {
      const response = await fetch(`${this.baseUrl}/access/history?limit=${limit}`);
      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error fetching access history:', error);
      return [];
    }
    */
  }

  /**
   * Verify face image using the new async task system
   * @param imageDataUrl - Data URL of the face image
   * @param useQuickVerify - Whether to use quick verification mode
   * @returns Promise with verification response
   */
  async verifyFace(imageDataUrl: string, useQuickVerify: boolean = true): Promise<VerificationResponse> {
    const startTime = Date.now();
    
    try {
      // Step 1: Start verification task
      const taskResponse = await this.startVerificationTask(imageDataUrl, useQuickVerify);
      
      if (!taskResponse.success || !taskResponse.task_id) {
        throw new Error(taskResponse.error || 'Failed to start verification task');
      }

      // Step 2: Poll for results
      const result = await this.pollVerificationResults(taskResponse.task_id);
      
      const endTime = Date.now();
      const totalProcessingTime = (endTime - startTime) / 1000; // Convert to seconds
      
      return {
        success: result.success,
        match_found: result.match_found || false,
        best_match: result.person || result.best_match || undefined,
        processing_time: totalProcessingTime,
        total_persons_checked: result.persons_checked || result.total_persons_checked || 0,
        error: result.error
      };
    } catch (error) {
      console.error('API Error:', error);
      
      if (error instanceof TypeError && error.message.includes('Failed to fetch')) {
        throw new Error('Cannot connect to backend. Make sure the server is running on http://localhost:8000');
      }
      
      throw error;
    }
  }

  /**
   * Start verification task (Step 1)
   */
  private async startVerificationTask(imageDataUrl: string, useQuickVerify: boolean): Promise<VerificationTaskResponse> {
    // Convert data URL to Blob
    const blob = await fetch(imageDataUrl).then(r => r.blob());
    
    // Create FormData
    const formData = new FormData();
    formData.append('image', blob, 'face.jpg');
    
    // Choose endpoint based on verification mode
    const endpoint = useQuickVerify ? '/api/quick-verify/' : '/api/verify-face/';
    
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'POST',
      body: formData,
    });
    
    const data = await response.json();
    
    if (response.status === 202) {
      // Task started successfully
      return data;
    } else if (!response.ok) {
      throw new Error(data.error || `HTTP ${response.status}: ${response.statusText}`);
    }
    
    return data;
  }

  /**
   * Poll for verification results (Step 2)
   */
  private async pollVerificationResults(taskId: string, maxAttempts: number = 30): Promise<VerificationStatusResponse> {
    let attempts = 0;
    
    return new Promise((resolve, reject) => {
      const pollInterval = setInterval(async () => {
        attempts++;
        
        try {
          const response = await fetch(`${API_BASE_URL}/api/verify-status/?task_id=${taskId}`);
          const data = await response.json();
          
          if (response.status === 200) {
            // Processing complete
            clearInterval(pollInterval);
            resolve(data);
          } else if (response.status === 202) {
            // Still processing, continue polling
            console.log(`Verification in progress... (attempt ${attempts}/${maxAttempts})`);
          } else {
            // Error occurred
            clearInterval(pollInterval);
            reject(new Error(data.error || `HTTP ${response.status}: ${response.statusText}`));
          }
          
        } catch (error) {
          clearInterval(pollInterval);
          reject(error);
        }
        
        // Timeout after maxAttempts
        if (attempts >= maxAttempts) {
          clearInterval(pollInterval);
          reject(new Error('Verification timeout - please try again'));
        }
      }, 1000); // Poll every 1 second
    });
  }
}

// Export singleton instance
export const apiService = new ApiService();

// Example usage in components:
/*
import { apiService } from '../utils/api';

// In your component
const handleFaceCapture = async (imageData: string) => {
  try {
    const result = await apiService.submitFaceForAccess(imageData);

    if (result.accessGranted) {
      console.log('✅ Access granted!');
      // Handle successful access
    } else {
      console.log('❌ Access denied!');
      // Handle denied access
    }
  } catch (error) {
    console.error('Error verifying access:', error);
    // Handle error
  }
};
*/
