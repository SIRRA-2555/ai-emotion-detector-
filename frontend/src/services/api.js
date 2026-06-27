import axios from 'axios';

const getApiBase = () => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }
  // Seamlessly match window hostname (e.g. localhost vs 127.0.0.1)
  const hostname = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
  return `http://${hostname}:5000/api`;
};

const API_BASE = getApiBase();

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request interceptor to automatically attach authorization details
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    const customApiKey = localStorage.getItem('openai_key_override');

    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }

    if (customApiKey) {
      config.headers['X-OpenAI-Key-Override'] = customApiKey;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to yield data directly and simplify error extraction
api.interceptors.response.use(
  (response) => {
    return response.data;
  },
  (error) => {
    // Gracefully parse backend validation messages
    const message = error.response?.data?.msg || 
                    error.response?.data?.message || 
                    error.message || 
                    'A connection issue occurred.';
    return Promise.reject(new Error(message));
  }
);

export const authAPI = {
  register: (userData) => api.post('/auth/register', userData),
  login: (credentials) => api.post('/auth/login', credentials),
  getUser: () => api.get('/auth/profile'),
  updateProfile: (profileData) => api.put('/auth/profile', profileData),
  forgotPassword: (data) => api.post('/auth/forgot-password', data),
  resetPassword: (data) => api.post('/auth/reset-password', data)
};

export const tutorAPI = {
  getHistory: () => api.get('/tutor/history'),
  clearHistory: () => api.delete('/tutor/history'),
  getDeletedHistory: () => api.get('/tutor/history/deleted'),
  restoreHistory: (messageIds = []) => api.post('/tutor/history/restore', { messageIds }),
  deleteSingleMessage: (id) => api.delete(`/tutor/history/${id}`),
  getSpeechUrl: (text, lang) => {
    const token = localStorage.getItem('token') || '';
    return `${API_BASE}/tutor/speech?text=${encodeURIComponent(text)}&lang=${lang}&token=${encodeURIComponent(token)}`;
  },
  sendChatMessage: (text, faceEmotion = null, focusLevel = null, engagementScore = null, fileId = null, studyMode = 'Focus Mode') => 
    api.post('/tutor/chat', { text, faceEmotion, focusLevel, engagementScore, fileId, studyMode }),
  
  /**
   * SSE Streaming Chat — Consumes Server-Sent Events for real-time token streaming
   * @param {string} text - User message
   * @param {string} faceEmotion - Current detected emotion
   * @param {number} focusLevel - Current focus level
   * @param {number} engagementScore - Current engagement score
   * @param {string} fileId - ID of uploaded file context
   * @param {function} onToken - Callback for each token chunk received
   * @param {function} onMeta - Callback for metadata (emotion, strategy, topic, etc.)
   * @param {function} onDone - Callback when streaming completes
   * @param {function} onError - Callback for errors
   */
  streamChatMessage: async (text, faceEmotion, focusLevel, engagementScore, fileId, studyMode, onToken, onMeta, onDone, onError) => {
    try {
      const token = localStorage.getItem('token');
      const customApiKey = localStorage.getItem('openai_key_override');
      
      const headers = {
        'Content-Type': 'application/json',
        'Authorization': token ? `Bearer ${token}` : '',
      };
      if (customApiKey) {
        headers['X-OpenAI-Key-Override'] = customApiKey;
      }

      const response = await fetch(`${API_BASE}/tutor/chat/stream`, {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({ text, faceEmotion, focusLevel, engagementScore, fileId, studyMode })
      });

      if (!response.ok) {
        throw new Error(`Stream request failed: ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop(); // Keep incomplete line in buffer

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              
              if (data.type === 'meta' && onMeta) {
                onMeta(data);
              } else if (data.type === 'token' && onToken) {
                onToken(data.content);
              } else if (data.type === 'done' && onDone) {
                onDone();
              } else if (data.type === 'error' && onError) {
                onError(data.message);
              }
            } catch (parseErr) {
              // Skip malformed SSE lines
            }
          }
        }
      }
    } catch (err) {
      if (onError) onError(err.message);
    }
  },

  sendVoiceMessage: (audioBlob, faceEmotion = null, focusLevel = null, engagementScore = null, studyMode = 'Focus Mode') => {
    const formData = new FormData();
    
    // Dynamically match file extension to the audioBlob MIME type
    let ext = 'webm';
    if (audioBlob && audioBlob.type) {
      if (audioBlob.type.includes('ogg')) ext = 'ogg';
      else if (audioBlob.type.includes('mp4')) ext = 'mp4';
      else if (audioBlob.type.includes('wav')) ext = 'wav';
      else if (audioBlob.type.includes('mpeg') || audioBlob.type.includes('mp3')) ext = 'mp3';
    }
    
    formData.append('audio', audioBlob, `voice.${ext}`);
    if (faceEmotion) formData.append('faceEmotion', faceEmotion);
    if (focusLevel !== null) formData.append('focusLevel', focusLevel);
    if (engagementScore !== null) formData.append('engagementScore', engagementScore);
    if (studyMode) formData.append('studyMode', studyMode);
    
    return api.post('/tutor/voice', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
  },
  syncEmotion: (emotion, focusLevel = null, engagementScore = null) => 
    api.post('/tutor/emotion', { emotion, focusLevel, engagementScore })
};

export const filesAPI = {
  uploadFile: (file, onUploadProgress) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/files/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      },
      onUploadProgress: (progressEvent) => {
        if (onUploadProgress && progressEvent.total) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onUploadProgress(percent);
        }
      }
    });
  },
  getRecent: () => api.get('/files/recent'),
  deleteFile: (id) => api.delete(`/files/${id}`)
};

export const dashboardAPI = {
  getStats: () => api.get('/dashboard/stats'),
  getQuiz: () => api.get('/dashboard/quiz'),
  submitQuiz: (quizData) => api.post('/dashboard/quiz/submit', quizData),
  getRevisionPlan: () => api.get('/dashboard/revision-plan')
};
