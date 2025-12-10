export enum Sender {
  User = 'user',
  Bot = 'bot',
  System = 'system'
}

export interface Message {
  id: string;
  text: string;
  sender: Sender;
  timestamp: Date;
  imageUrl?: string;
  audioUrl?: string;
  isThinking?: boolean;
  toolUsage?: 'search' | 'medical' | 'none';
  groundingUrls?: Array<{uri: string, title: string}>;
}

export enum AppMode {
  Chat = 'chat',
  Live = 'live',
  Crisis = 'crisis'
}

export interface UserProfile {
  name?: string;
  mood?: string;
}

export enum Emotion {
  Neutral = 'Neutral',
  Happy = 'Happy',
  Sad = 'Sad',
  Angry = 'Angry',
  Anxious = 'Anxious',
  Fear = 'Fear'
}
