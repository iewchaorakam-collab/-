import { initializeApp, getApps, getApp } from "firebase/app";
import { 
  getAuth, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged,
  User
} from "firebase/auth";
import { 
  getFirestore, 
  collection, 
  addDoc, 
  onSnapshot, 
  query, 
  orderBy,
  limit,
  serverTimestamp,
  Firestore
} from "firebase/firestore";
import { ScoreRecord } from "./types";

// ==========================================
// 🔴 คำแนะนำสำหรับการเชื่อมต่อกับ Firebase (Physics M5)
// ==========================================
// 1. นำข้อมูล Firebase Config จาก Firebase Console ของโปรเจกต์ Physics M5 มาวางแทนที่ด้านล่างนี้
// 2. ตรวจสอบให้แน่ใจว่าได้เปิดใช้งาน Firebase Authentication ด้วยวิธี Google Sign-In ใน Console แล้ว
// 3. ตรวจสอบให้แน่ใจว่าได้สร้างฐานข้อมูล Cloud Firestore เรียบร้อยแล้ว
const firebaseConfig = {
  apiKey: "YOUR_API_KEY_PLACEHOLDER", // ตัวอย่าง: "AIzaSy..."
  authDomain: "physics-m5.firebaseapp.com",
  projectId: "physics-m5",
  storageBucket: "physics-m5.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};

// ตรวจสอบว่าแอปถูกแก้ Config หรือยัง
const isConfigPlaceholder = 
  firebaseConfig.apiKey === "YOUR_API_KEY_PLACEHOLDER" || 
  firebaseConfig.apiKey.startsWith("YOUR_");

let app;
let auth: any = null;
let db: any = null;
const googleProvider = new GoogleAuthProvider();
let isUsingMock = true;

if (!isConfigPlaceholder) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    auth = getAuth(app);
    db = getFirestore(app);
    isUsingMock = false;
    console.log("🔥 Connected to Firebase Firestore of Project: Physics M5!");
  } catch (error) {
    console.error("⚠️ Failed to initialize Firebase SDK, falling back to mock storage:", error);
    isUsingMock = true;
  }
} else {
  console.log("ℹ️ Running in Sandbox LocalStorage Fallback mode. Please provide your Physics M5 Firebase configuration inside '/src/firebase.ts' to connect to your live project.");
  isUsingMock = true;
}

// ==========================================
// 🛠️ MOCK FALLBACK SYSTEM (สำหรับให้พรีวิวทำงานได้ทันที)
// ==========================================
// จำลองพฤติกรรมของ Firestore Realtime Listeners และ Database บน LocalStorage
const MOCK_STORAGE_KEY = "physics_m5_behavior_records";

const getLocalRecords = (): ScoreRecord[] => {
  const data = localStorage.getItem(MOCK_STORAGE_KEY);
  if (!data) {
    // ข้อมูลจำลองเริ่มต้นเพื่อความสวยงาม
    const initial: ScoreRecord[] = [
      {
        id: "mock-1",
        studentId: "50101",
        studentName: "นายสมชาย ใจดี",
        reason: "ช่วยเหลืองานครูจัดเตรียมห้องเรียนฟิสิกส์",
        points: 1,
        timestamp: new Date(Date.now() - 3600000 * 2),
        recorderEmail: "iewchaorakam@gmail.com",
        recorderName: "ครูไอซ์ (Admin)"
      },
      {
        id: "mock-2",
        studentId: "50102",
        studentName: "นางสาวสมศรี เรียนดี",
        reason: "ส่งงานปฏิบัติการทดลองแสงและทัศนูปกรณ์ครบถ้วน",
        points: 1,
        timestamp: new Date(Date.now() - 3600000),
        recorderEmail: "iewchaorakam@gmail.com",
        recorderName: "ครูไอซ์ (Admin)"
      },
      {
        id: "mock-3",
        studentId: "50103",
        studentName: "นายรักดี ขยันเรียน",
        reason: "เข้าเรียนสาย เกิน 15 นาที",
        points: -1,
        timestamp: new Date(Date.now() - 1800000),
        recorderEmail: "iewchaorakam@gmail.com",
        recorderName: "ครูไอซ์ (Admin)"
      }
    ];
    localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }
  try {
    return JSON.parse(data).map((r: any) => ({
      ...r,
      timestamp: new Date(r.timestamp)
    }));
  } catch {
    return [];
  }
};

const saveLocalRecords = (records: ScoreRecord[]) => {
  localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(records));
  // แจ้งผู้ฟังแบบเรียลไทม์ (Custom Event)
  window.dispatchEvent(new CustomEvent("mock-records-updated", { detail: records }));
};

// ==========================================
// 🚀 EXPORT FUNCTIONS (Firestore และ Mock ทำงานเหมือนกัน)
// ==========================================

export { auth, db, googleProvider, isUsingMock, isConfigPlaceholder };

// 1. เพิ่มบันทึกคะแนน (addDoc เทียบเท่า)
export async function addBehaviorRecord(recordData: Omit<ScoreRecord, "id" | "timestamp">) {
  if (!isUsingMock && db) {
    // บันทึกลง Firestore จริง
    const colRef = collection(db, "behavior_records");
    return await addDoc(colRef, {
      ...recordData,
      timestamp: serverTimestamp()
    });
  } else {
    // บันทึกลง Mock Storage
    const records = getLocalRecords();
    const newRecord: ScoreRecord = {
      ...recordData,
      id: "local-" + Math.random().toString(36).substr(2, 9),
      timestamp: new Date()
    };
    records.unshift(newRecord); // นำขึ้นล่าสุด
    saveLocalRecords(records);
    return newRecord;
  }
}

// 2. ดึงข้อมูลแบบเรียลไทม์ (onSnapshot เทียบเท่า)
export function subscribeToBehaviorRecords(callback: (records: ScoreRecord[]) => void) {
  if (!isUsingMock && db) {
    const colRef = collection(db, "behavior_records");
    const q = query(colRef, orderBy("timestamp", "desc"), limit(100));
    
    return onSnapshot(q, (snapshot) => {
      const records: ScoreRecord[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        records.push({
          id: doc.id,
          studentId: data.studentId || "",
          studentName: data.studentName || "",
          reason: data.reason || "",
          points: Number(data.points) || 0,
          timestamp: data.timestamp ? data.timestamp.toDate() : new Date(),
          recorderEmail: data.recorderEmail || "",
          recorderName: data.recorderName || ""
        });
      });
      callback(records);
    }, (error) => {
      console.error("Firestore subscription error:", error);
    });
  } else {
    // ดึงจาก Mock Storage และคอยฟัง Event การเปลี่ยนแปลง
    callback(getLocalRecords());
    
    const handleUpdate = (e: any) => {
      callback(e.detail);
    };
    
    window.addEventListener("mock-records-updated", handleUpdate);
    return () => {
      window.removeEventListener("mock-records-updated", handleUpdate);
    };
  }
}

// 3. ระบบผู้ใช้งานจำลอง (เมื่อรันใน Mock Mode)
export function subscribeToAuth(callback: (user: any) => void) {
  if (!isUsingMock && auth) {
    return onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        callback({
          uid: firebaseUser.uid,
          email: firebaseUser.email || "",
          displayName: firebaseUser.displayName || "ผู้ใช้",
          photoURL: firebaseUser.photoURL || "",
          // กำหนดให้ iewchaorakam@gmail.com เป็น Admin เสมอ
          isAdmin: firebaseUser.email === "iewchaorakam@gmail.com"
        });
      } else {
        callback(null);
      }
    });
  } else {
    // ระบบจำลองสำหรับพัฒนาบน Sandbox
    const getLocalUser = () => {
      const saved = localStorage.getItem("physics_m5_mock_user");
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch {
          return null;
        }
      }
      return null;
    };
    
    callback(getLocalUser());
    
    const handleAuthChange = () => {
      callback(getLocalUser());
    };
    
    window.addEventListener("mock-auth-changed", handleAuthChange);
    return () => {
      window.removeEventListener("mock-auth-changed", handleAuthChange);
    };
  }
}

// 4. เข้าสู่ระบบ (Sign In)
export async function signInWithGoogle() {
  if (!isUsingMock && auth) {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      return result.user;
    } catch (error) {
      console.error("Google Sign-In Error:", error);
      throw error;
    }
  } else {
    // จำลองการเข้าสู่ระบบ
    // สุ่มข้อมูลผู้ใช้งาน หรือใช้โปรไฟล์ของเจ้าของระบบ
    const mockUser = {
      uid: "mock-admin-123",
      email: "iewchaorakam@gmail.com", // แอดมินเริ่มต้น
      displayName: "ครูไอซ์ (Physics M5)",
      photoURL: "https://api.dicebear.com/7.x/adventurer/svg?seed=physics",
      isAdmin: true
    };
    localStorage.setItem("physics_m5_mock_user", JSON.stringify(mockUser));
    window.dispatchEvent(new Event("mock-auth-changed"));
    return mockUser;
  }
}

// 5. ลงชื่อออก (Sign Out)
export async function handleSignOut() {
  if (!isUsingMock && auth) {
    await signOut(auth);
  } else {
    localStorage.removeItem("physics_m5_mock_user");
    window.dispatchEvent(new Event("mock-auth-changed"));
  }
}
