export interface ScoreRecord {
  id: string;
  studentId: string;
  studentName: string;
  reason: string;
  points: number; // +1 or -1
  timestamp: any; // Date or Firestore Timestamp
  recorderEmail: string;
  recorderName: string;
}

export interface StudentSummary {
  studentId: string;
  studentName: string;
  totalScore: number;
  goodPoints: number;
  badPoints: number;
  lastUpdated: any;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  isAdmin: boolean;
}
