
import { defineString } from 'firebase-functions/params';

// This safely retrieves the GROQ_API_KEY from Firebase Functions config.
// Set it locally with: firebase functions:config:set groq.key="YOUR_KEY"
const groqApiKey = defineString('GROQ_KEY', {
  description: 'API Key for Groq Chat Completions API',
  label: 'Groq API Key',
});

export const getConfig = () => {
    return {
        GROQ_API_KEY: groqApiKey.value()
    };
};
