import { useState, useEffect } from "react";
import { 
  addBehaviorRecord, 
  subscribeToBehaviorRecords, 
  subscribeToAuth, 
  signInWithGoogle, 
  handleSignOut, 
  isUsingMock, 
  isConfigPlaceholder 
} from "./firebase";
import { ScoreRecord, StudentSummary, UserProfile } from "./types";
import { 
  Shield, 
  User, 
  PlusCircle, 
  MinusCircle, 
  History, 
  Search, 
  LogOut, 
  LogIn, 
  AlertCircle, 
  Database, 
  Sparkles, 
  BookOpen, 
  Award, 
  Clock, 
  RotateCcw,
  UserCheck,
  TrendingUp,
  Download,
  Info
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

export default function App() {
  // Authentication State
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Behavior Records State
  const [records, setRecords] = useState<ScoreRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Form State
  const [studentId, setStudentId] = useState("");
  const [studentName, setStudentName] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState("");
  const [pointsFilter, setPointsFilter] = useState<"all" | "positive" | "negative">("all");
  
  // Show Instruction Panel State
  const [showConfigGuide, setShowConfigGuide] = useState(false);

  // Preset Reasons for Quick Input
  const presetReasons = [
    { text: "ช่วยเหลืองานครูและห้องเรียนฟิสิกส์", points: 1, type: "good" },
    { text: "ตอบคำถามและมีส่วนร่วมในชั้นเรียน", points: 1, type: "good" },
    { text: "ส่งรายงานการทดลองฟิสิกส์ตรงเวลา", points: 1, type: "good" },
    { text: "ทำคะแนนทดสอบย่อยได้ยอดเยี่ยม", points: 1, type: "good" },
    { text: "เข้าเรียนสาย เกิน 15 นาที", points: -1, type: "bad" },
    { text: "ไม่ส่งงาน/แบบฝึกหัดตามกำหนด", points: -1, type: "bad" },
    { text: "รบกวนสมาธิผู้อื่นระหว่างทำการทดลอง", points: -1, type: "bad" },
    { text: "ไม่เตรียมอุปกรณ์การทดลองฟิสิกส์มาเรียน", points: -1, type: "bad" },
  ];

  // Subscribe to Authentication state
  useEffect(() => {
    setAuthLoading(true);
    const unsubscribe = subscribeToAuth((profile) => {
      setUser(profile);
      setAuthLoading(false);
    });
    return () => {
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, []);

  // Subscribe to Behavior Records (Real-time Firestore / Mock)
  useEffect(() => {
    setLoading(true);
    const unsubscribe = subscribeToBehaviorRecords((fetchedRecords) => {
      setRecords(fetchedRecords);
      setLoading(false);
    });
    return () => {
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, []);

  // Compute Student Summaries dynamically from records
  const studentSummaries: StudentSummary[] = Object.values(
    records.reduce((acc: { [key: string]: StudentSummary }, record) => {
      const key = record.studentId;
      if (!acc[key]) {
        acc[key] = {
          studentId: record.studentId,
          studentName: record.studentName,
          totalScore: 0,
          goodPoints: 0,
          badPoints: 0,
          lastUpdated: record.timestamp,
        };
      }

      const points = Number(record.points);
      acc[key].totalScore += points;
      if (points > 0) {
        acc[key].goodPoints += points;
      } else {
        acc[key].badPoints += Math.abs(points);
      }

      // Keep latest timestamp
      if (new Date(record.timestamp) > new Date(acc[key].lastUpdated)) {
        acc[key].lastUpdated = record.timestamp;
      }

      return acc;
    }, {} as { [key: string]: StudentSummary })
  ) as StudentSummary[];
  
  // Sort by total score descending (leaderboard)
  const sortedStudentSummaries = [...studentSummaries].sort((a, b) => b.totalScore - a.totalScore); // Sort will happen next, let's sort on the typed array below or inline

  // Filtered lists
  const filteredRecords = records.filter((r) => {
    const matchesSearch = 
      r.studentId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.reason.toLowerCase().includes(searchTerm.toLowerCase());
    
    if (pointsFilter === "positive") return matchesSearch && r.points > 0;
    if (pointsFilter === "negative") return matchesSearch && r.points < 0;
    return matchesSearch;
  });

  const filteredSummaries = sortedStudentSummaries.filter((s) => 
    s.studentId.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.studentName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Handlers
  const handleSelectPreset = (text: string) => {
    setReason(text);
  };

  const handleScoreAction = async (pointType: 1 | -1) => {
    setFormError("");
    setFormSuccess("");

    if (!user) {
      setFormError("⚠️ กรุณาเข้าสู่ระบบด้วย Google ก่อนทำรายการ");
      return;
    }

    if (!user.isAdmin) {
      setFormError("❌ บัญชีของคุณไม่มีสิทธิ์บันทึกคะแนน (สิทธิ์เฉพาะ Admin: iewchaorakam@gmail.com)");
      return;
    }

    if (!studentId.trim()) {
      setFormError("⚠️ กรุณากรอกรหัสนักเรียน");
      return;
    }

    if (!studentName.trim()) {
      setFormError("⚠️ กรุณากรอกชื่อ-นามสกุลนักเรียน");
      return;
    }

    if (!reason.trim()) {
      setFormError("⚠️ กรุณากรอกเหตุผลพฤติกรรม");
      return;
    }

    setSubmitting(true);
    try {
      await addBehaviorRecord({
        studentId: studentId.trim(),
        studentName: studentName.trim(),
        reason: reason.trim(),
        points: pointType,
        recorderEmail: user.email,
        recorderName: user.displayName,
      });

      setFormSuccess(`🎉 บันทึกคะแนนพฤติกรรมเรียบร้อยแล้ว (${pointType > 0 ? "+1 คะแนนความดี" : "-1 คะแนนพฤติกรรม"})`);
      
      // Clear form except student metadata for convenience of multiple entries
      setReason("");
      
      // Clear success notification after 4 seconds
      setTimeout(() => setFormSuccess(""), 4000);
    } catch (err: any) {
      console.error(err);
      setFormError("❌ เกิดข้อผิดพลาดในการบันทึกข้อมูล: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const triggerMockLogin = async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      alert("ไม่สามารถเข้าสู่ระบบได้");
    }
  };

  const triggerSignOut = async () => {
    try {
      await handleSignOut();
    } catch (err) {
      console.error(err);
    }
  };

  // Format date helper
  const formatDate = (dateInput: any) => {
    if (!dateInput) return "-";
    const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
    return date.toLocaleString("th-TH", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans" id="app_root">
      
      {/* HEADER SECTION */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50 shadow-sm" id="header">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          
          {/* Logo & Title */}
          <div className="flex items-center space-x-3">
            <div className="bg-indigo-600 text-white p-2.5 rounded-xl shadow-md shadow-indigo-100 flex items-center justify-center">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight flex items-center">
                ระบบบันทึกคะแนนพฤติกรรมนักเรียน
                <span className="hidden sm:inline-block ml-2 text-xs bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full font-medium">
                  ฟิสิกส์ ม.5 (Physics M5)
                </span>
              </h1>
              <p className="text-xs text-slate-500 hidden sm:block">บันทึกความดี ปรับพฤติกรรม และสรุปผลคะแนนแบบเรียลไทม์</p>
            </div>
          </div>

          {/* User Profile & Connection state */}
          <div className="flex items-center space-x-3">
            {/* Connection Indicator */}
            {isUsingMock ? (
              <span 
                onClick={() => setShowConfigGuide(!showConfigGuide)}
                className="hidden md:inline-flex items-center text-xs bg-amber-50 text-amber-800 px-2.5 py-1 rounded-full font-medium border border-amber-200 cursor-pointer hover:bg-amber-100 transition-colors"
                title="คลิกเพื่อดูวิธีเชื่อมต่อโปรเจกต์ Firebase ของคุณเอง"
              >
                <Database className="w-3.5 h-3.5 mr-1 text-amber-500 animate-pulse" />
                โหมดจำลอง (คลิกวิธีเชื่อมต่อ Firebase)
              </span>
            ) : (
              <span className="hidden md:inline-flex items-center text-xs bg-emerald-50 text-emerald-800 px-2.5 py-1 rounded-full font-medium border border-emerald-200">
                <Database className="w-3.5 h-3.5 mr-1 text-emerald-500" />
                Firebase connected (Physics M5)
              </span>
            )}

            {authLoading ? (
              <div className="w-8 h-8 rounded-full border-2 border-slate-200 border-t-indigo-600 animate-spin" />
            ) : user ? (
              <div className="flex items-center space-x-2">
                <div className="text-right hidden sm:block">
                  <div className="text-sm font-semibold text-slate-900 flex items-center justify-end">
                    {user.displayName}
                    {user.isAdmin && (
                      <span className="ml-1 bg-red-100 text-red-800 text-[10px] px-1.5 py-0.5 rounded-md font-bold flex items-center">
                        <Shield className="w-2.5 h-2.5 mr-0.5" />
                        Admin
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500">{user.email}</div>
                </div>
                
                {user.photoURL ? (
                  <img src={user.photoURL} alt={user.displayName} className="w-9 h-9 rounded-full border border-slate-200" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 border border-slate-200">
                    <User className="w-5 h-5" />
                  </div>
                )}

                <button 
                  onClick={triggerSignOut}
                  className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                  title="ออกจากระบบ"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </div>
            ) : (
              <button
                onClick={triggerMockLogin}
                className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 rounded-xl flex items-center space-x-2 shadow-sm shadow-indigo-100 transition-all active:scale-98"
              >
                <LogIn className="w-4 h-4" />
                <span>ลงชื่อเข้าใช้งาน</span>
              </button>
            )}
          </div>

        </div>
      </header>

      {/* FIREBASE CONFIG GUIDE DRAWER */}
      <AnimatePresence>
        {showConfigGuide && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-amber-50 border-b border-amber-200 overflow-hidden"
            id="config_guide"
          >
            <div className="max-w-4xl mx-auto p-4 sm:p-6 text-amber-900 text-sm">
              <div className="flex items-start space-x-3">
                <Info className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
                <div className="space-y-3">
                  <h3 className="font-bold text-base text-amber-950">🔥 วิธีเชื่อมต่อแอปพลิเคชันนี้เข้ากับ Firebase ของจริงของคุณ (โปรเจกต์ Physics M5)</h3>
                  <p>
                    เนื่องจากแอปพลิเคชันนี้กำลังทำงานอยู่ในโหมดจำลองพรีวิว (Sandbox) เพื่อรักษาความปลอดภัยของรหัสลับของคุณ คุณสามารถอัปเกรดเป็นฐานข้อมูลคลาวด์ Firebase จริงได้ใน 3 ขั้นตอนสั้นๆ:
                  </p>
                  <ol className="list-decimal list-inside space-y-2 pl-2">
                    <li>เปิดไฟล์ <code className="bg-amber-100 px-1 py-0.5 rounded font-mono text-xs font-bold">/src/firebase.ts</code> ในโปรเจกต์นี้</li>
                    <li>ไปที่โค้ดแถวบรรทัดที่ 21 ค้นหาตัวแปร <code className="bg-amber-100 px-1 py-0.5 rounded font-mono text-xs">firebaseConfig</code></li>
                    <li>นำเอาข้อมูล Firebase Config ที่คัดลอกมาจาก Firebase Console ของคุณมาวางแทนที่ จากนั้นกดบันทึก</li>
                  </ol>
                  <p className="text-xs text-amber-800">
                    *เมื่อเสร็จสิ้น ระบบจะเปลี่ยนไปใช้ Cloud Firestore แบ็กเอนด์ของคุณทันที พร้อมรองรับระบบ Google Sign-In และระบบเรียลไทม์อย่างสมบูรณ์แบบ!
                  </p>
                  <button 
                    onClick={() => setShowConfigGuide(false)}
                    className="mt-2 bg-amber-800 hover:bg-amber-900 text-white text-xs px-3 py-1.5 rounded-lg transition-colors font-medium"
                  >
                    เข้าใจแล้ว ปิดหน้านี้
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CORE LAYOUT */}
      <main className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8" id="main_content">
        
        {/* BANNER NOTIFICATION (Admin requirement notice) */}
        {!authLoading && (!user || !user.isAdmin) && (
          <div className="mb-6 bg-indigo-50 border border-indigo-200 rounded-2xl p-4 flex items-start space-x-3 text-indigo-900" id="admin_alert">
            <Shield className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <span className="font-bold">ระบบตรวจสอบสิทธิ์: </span>
              {user ? (
                <span>คุณล็อกอินในฐานะผู้ใช้ทั่วไป ({user.email}) ท่านสามารถเปิดดูหน้าต่างคะแนนและประวัติได้ แต่จะไม่สามารถให้คะแนน/หักคะแนนได้ สิทธิ์ผู้ดูแลระบบ (Admin) สงวนไว้เฉพาะอีเมล <strong className="underline text-indigo-950 font-bold">iewchaorakam@gmail.com</strong> เท่านั้น</span>
              ) : (
                <span>กรุณาลงชื่อเข้าใช้งานด้วย Google Account ของท่าน หากท่านใช้บัญชี <strong className="underline text-indigo-950 font-bold">iewchaorakam@gmail.com</strong> ระบบจะมอบสิทธิ์ผู้ดูแลระบบ (Admin) ในการเพิ่ม-หักคะแนนให้ทันที</span>
              )}
            </div>
          </div>
        )}

        {/* HERO/SUMMARY SECTION */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8" id="highlights">
          {/* Total Students Card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 flex items-center justify-between shadow-sm">
            <div className="space-y-1">
              <p className="text-sm text-slate-500 font-medium">นักเรียนที่ได้รับการบันทึก</p>
              <h3 className="text-3xl font-bold text-slate-900">{studentSummaries.length} คน</h3>
              <p className="text-xs text-slate-400">ในวิชาฟิสิกส์ ม.5</p>
            </div>
            <div className="bg-indigo-50 text-indigo-600 p-3 rounded-xl">
              <UserCheck className="w-8 h-8" />
            </div>
          </div>

          {/* Total Points Added */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 flex items-center justify-between shadow-sm">
            <div className="space-y-1">
              <p className="text-sm text-slate-500 font-medium">คะแนนพฤติกรรมความดีสะสม</p>
              <h3 className="text-3xl font-bold text-emerald-600">
                +{records.filter(r => r.points > 0).reduce((sum, r) => sum + r.points, 0)} คะแนน
              </h3>
              <p className="text-xs text-slate-400">การกระทำและพฤติกรรมเชิงบวก</p>
            </div>
            <div className="bg-emerald-50 text-emerald-600 p-3 rounded-xl">
              <TrendingUp className="w-8 h-8" />
            </div>
          </div>

          {/* Total Deducted Points */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 flex items-center justify-between shadow-sm">
            <div className="space-y-1">
              <p className="text-sm text-slate-500 font-medium">คะแนนที่ถูกหักสะสม</p>
              <h3 className="text-3xl font-bold text-rose-600">
                {records.filter(r => r.points < 0).reduce((sum, r) => sum + r.points, 0)} คะแนน
              </h3>
              <p className="text-xs text-slate-400">พฤติกรรมที่ต้องปรับปรุงแก้ไข</p>
            </div>
            <div className="bg-rose-50 text-rose-600 p-3 rounded-xl">
              <Clock className="w-8 h-8" />
            </div>
          </div>
        </section>

        {/* WORKSPACE GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8" id="grid_workspace">
          
          {/* LEFT COLUMN: SCORING FORM (Span 5 on Large Screens) */}
          <section className="lg:col-span-5 space-y-6" id="form_section">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 overflow-hidden">
              <div className="flex items-center space-x-2.5 pb-4 border-b border-slate-100 mb-6">
                <Sparkles className="w-5 h-5 text-indigo-600" />
                <h2 className="text-lg font-bold text-slate-900">ฟอร์มบันทึกคะแนนพฤติกรรม</h2>
              </div>

              {/* Status or Permission Block overlay */}
              {(!user || !user.isAdmin) && (
                <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-5 mb-6 text-center">
                  <Shield className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-700">เฉพาะผู้ดูแลระบบที่มีสิทธิ์บันทึกคะแนน</p>
                  <p className="text-xs text-slate-500 mt-1">กรุณาเข้าสู่ระบบด้วยอีเมลผู้ดูแลระบบเพื่อเปิดใช้ฟอร์มนี้</p>
                  {!user && (
                    <button
                      onClick={triggerMockLogin}
                      className="mt-3 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-4 py-2 rounded-xl inline-flex items-center space-x-1.5 transition-all shadow-sm"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>ลงชื่อเข้าสู่ระบบด้วย Google</span>
                    </button>
                  )}
                </div>
              )}

              {/* Error & Success Messages */}
              {formError && (
                <div className="mb-4 bg-rose-50 text-rose-800 text-xs px-3.5 py-2.5 rounded-xl border border-rose-100 font-medium">
                  {formError}
                </div>
              )}
              {formSuccess && (
                <div className="mb-4 bg-emerald-50 text-emerald-800 text-xs px-3.5 py-2.5 rounded-xl border border-emerald-100 font-medium">
                  {formSuccess}
                </div>
              )}

              {/* Core Form */}
              <div className="space-y-4">
                
                {/* Student ID */}
                <div>
                  <label htmlFor="student_id" className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">
                    รหัสนักเรียน <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="student_id"
                    disabled={!user?.isAdmin || submitting}
                    placeholder="ตัวอย่าง: 50101"
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 focus:bg-white focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 rounded-xl px-4 py-2.5 text-sm transition-all outline-none disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>

                {/* Student Name */}
                <div>
                  <label htmlFor="student_name" className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">
                    ชื่อ - นามสกุล <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="student_name"
                    disabled={!user?.isAdmin || submitting}
                    placeholder="ตัวอย่าง: นายรักดี ขยันเรียน"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 focus:bg-white focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 rounded-xl px-4 py-2.5 text-sm transition-all outline-none disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>

                {/* Reason */}
                <div>
                  <label htmlFor="student_reason" className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">
                    เหตุผลพฤติกรรม / รายละเอียด <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    id="student_reason"
                    rows={3}
                    disabled={!user?.isAdmin || submitting}
                    placeholder="เช่น ช่วยจัดเตรียมอุปกรณ์ทดลองแสงและเลนส์, ไม่ส่งงานปฏิบัตการฟิสิกส์"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 focus:bg-white focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 rounded-xl px-4 py-2.5 text-sm transition-all outline-none disabled:opacity-60 disabled:cursor-not-allowed resize-none"
                  />
                </div>

                {/* Quick-select Tags for Teachers */}
                {user?.isAdmin && (
                  <div>
                    <span className="block text-xs font-semibold text-slate-500 mb-2">💡 เหตุผลด่วนยอดนิยม (คลิกเพื่อเลือกทันที)</span>
                    <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
                      {presetReasons.map((preset, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSelectPreset(preset.text)}
                          className={`text-xs px-2.5 py-1.5 rounded-lg border transition-all text-left truncate max-w-full ${
                            preset.type === "good"
                              ? "bg-emerald-50 text-emerald-800 border-emerald-100 hover:bg-emerald-100"
                              : "bg-rose-50 text-rose-800 border-rose-100 hover:bg-rose-100"
                          }`}
                        >
                          {preset.text} ({preset.points > 0 ? "+1" : "-1"})
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Two Action Buttons: Good point and Deduct point */}
                <div className="grid grid-cols-2 gap-3 pt-4">
                  {/* Good points button */}
                  <button
                    type="button"
                    disabled={!user?.isAdmin || submitting}
                    onClick={() => handleScoreAction(1)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium py-3 px-4 rounded-xl flex items-center justify-center space-x-1.5 transition-all shadow-md shadow-emerald-100 active:scale-98 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <PlusCircle className="w-5 h-5 shrink-0" />
                    <span className="text-sm">เพิ่มคะแนนความดี (+1)</span>
                  </button>

                  {/* Deduct points button */}
                  <button
                    type="button"
                    disabled={!user?.isAdmin || submitting}
                    onClick={() => handleScoreAction(-1)}
                    className="bg-rose-600 hover:bg-rose-700 text-white font-medium py-3 px-4 rounded-xl flex items-center justify-center space-x-1.5 transition-all shadow-md shadow-rose-100 active:scale-98 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <MinusCircle className="w-5 h-5 shrink-0" />
                    <span className="text-sm">หักคะแนน (-1)</span>
                  </button>
                </div>

              </div>
            </div>

            {/* QUICK SEARCH & TOTAL SCORE LEADERBOARD */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <div className="flex items-center space-x-2">
                  <TrendingUp className="w-5 h-5 text-indigo-600" />
                  <h2 className="text-base font-bold text-slate-900">ตารางอันดับคะแนนพฤติกรรม</h2>
                </div>
                <span className="text-xs text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full font-medium">
                  {studentSummaries.length} คนทั้งหมด
                </span>
              </div>

              <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                {filteredSummaries.length === 0 ? (
                  <div className="text-center py-8 text-slate-400 text-sm">
                    {searchTerm ? "🔎 ไม่พบผลลัพธ์การค้นหานักเรียน" : "📝 ยังไม่มีนักเรียนในระบบคะแนนในขณะนี้"}
                  </div>
                ) : (
                  filteredSummaries.map((summary) => {
                    const isPositive = summary.totalScore >= 0;
                    return (
                      <div 
                        key={summary.studentId}
                        className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100/70 border border-slate-150 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-mono font-medium text-slate-400">รหัส {summary.studentId}</p>
                          <p className="text-sm font-bold text-slate-800 truncate">{summary.studentName}</p>
                          <div className="flex items-center space-x-2 mt-0.5">
                            <span className="text-[11px] text-emerald-600">ความดี {summary.goodPoints}</span>
                            <span className="text-[11px] text-slate-300">•</span>
                            <span className="text-[11px] text-rose-500">ปรับปรุง {summary.badPoints}</span>
                          </div>
                        </div>
                        <div className="text-right shrink-0 ml-3">
                          <span className={`text-base font-bold px-3 py-1 rounded-full ${
                            summary.totalScore > 0 
                              ? "bg-emerald-100 text-emerald-800" 
                              : summary.totalScore < 0 
                                ? "bg-rose-100 text-rose-800" 
                                : "bg-slate-200 text-slate-700"
                          }`}>
                            {summary.totalScore > 0 ? `+${summary.totalScore}` : summary.totalScore}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </section>

          {/* RIGHT COLUMN: SCORING HISTORY TABLE (Span 7 on Large Screens) */}
          <section className="lg:col-span-7 space-y-6" id="history_section">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col h-full min-h-[500px]">
              
              {/* Header inside right column */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-slate-100 mb-6 gap-3">
                <div className="flex items-center space-x-2.5">
                  <History className="w-5 h-5 text-indigo-600" />
                  <h2 className="text-lg font-bold text-slate-900">ประวัติการบันทึกคะแนนพฤติกรรม</h2>
                </div>

                {/* Filter points buttons */}
                <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-semibold self-start sm:self-auto">
                  <button
                    onClick={() => setPointsFilter("all")}
                    className={`px-3 py-1.5 rounded-lg transition-all ${
                      pointsFilter === "all" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    ทั้งหมด
                  </button>
                  <button
                    onClick={() => setPointsFilter("positive")}
                    className={`px-3 py-1.5 rounded-lg transition-all ${
                      pointsFilter === "positive" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    คะแนนบวก (+)
                  </button>
                  <button
                    onClick={() => setPointsFilter("negative")}
                    className={`px-3 py-1.5 rounded-lg transition-all ${
                      pointsFilter === "negative" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    คะแนนลบ (-)
                  </button>
                </div>
              </div>

              {/* SEARCH BAR INPUT */}
              <div className="relative mb-6">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                <input
                  type="text"
                  placeholder="ค้นหาตามรหัส, ชื่อนักเรียน, หรือพฤติกรรม..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 rounded-xl pl-10 pr-4 py-2.5 text-sm transition-all outline-none"
                />
              </div>

              {/* LOADING STATE AND LOGS TABLE */}
              <div className="flex-grow overflow-x-auto min-h-[300px]">
                {loading ? (
                  <div className="flex flex-col items-center justify-center py-24 space-y-3">
                    <div className="w-10 h-10 rounded-full border-3 border-slate-200 border-t-indigo-600 animate-spin" />
                    <p className="text-sm text-slate-500">กำลังดาวน์โหลดประวัติคะแนนแบบเรียลไทม์...</p>
                  </div>
                ) : filteredRecords.length === 0 ? (
                  <div className="text-center py-20 text-slate-400 flex flex-col items-center justify-center space-y-2">
                    <Search className="w-12 h-12 text-slate-300" />
                    <p className="text-base font-semibold text-slate-600">ไม่พบบันทึกคะแนนพฤติกรรม</p>
                    <p className="text-xs text-slate-400 max-w-sm">
                      {searchTerm ? "กรุณาลองปรับการพิมพ์ตัวอักษรหรือคำค้นหาของคุณอีกครั้ง" : "กรุณาเริ่มกรอกคะแนนด้านซ้ายเพื่อเป็นพฤติกรรมคนแรกของชั้นเรียน!"}
                    </p>
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse" id="logs_table">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 text-xs font-semibold uppercase tracking-wider">
                        <th className="py-3 px-4 rounded-l-xl">วันเวลา</th>
                        <th className="py-3 px-4">รหัส / นักเรียน</th>
                        <th className="py-3 px-4">เหตุผลพฤติกรรม</th>
                        <th className="py-3 px-4 text-center">คะแนน</th>
                        <th className="py-3 px-4 rounded-r-xl">ผู้บันทึก</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredRecords.map((record) => {
                        const isGood = record.points > 0;
                        return (
                          <motion.tr 
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            key={record.id} 
                            className="hover:bg-slate-50/50 transition-colors"
                          >
                            {/* Timestamp */}
                            <td className="py-3 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                              <span className="flex items-center space-x-1">
                                <Clock className="w-3.5 h-3.5 text-slate-400" />
                                <span>{formatDate(record.timestamp)}</span>
                              </span>
                            </td>
                            
                            {/* Student Metadata */}
                            <td className="py-3 px-4">
                              <div>
                                <span className="inline-block text-[10px] font-mono font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded mb-0.5">
                                  {record.studentId}
                                </span>
                                <div className="font-bold text-slate-800">{record.studentName}</div>
                              </div>
                            </td>

                            {/* Behavior Reason */}
                            <td className="py-3 px-4">
                              <div className="text-slate-600 max-w-[200px] sm:max-w-xs break-words">
                                {record.reason}
                              </div>
                            </td>

                            {/* Points badge */}
                            <td className="py-3 px-4 text-center">
                              <span className={`inline-flex items-center justify-center font-bold px-2 py-1 text-xs rounded-full min-w-12 ${
                                isGood 
                                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200" 
                                  : "bg-rose-50 text-rose-800 border border-rose-200"
                              }`}>
                                {isGood ? `+${record.points}` : record.points}
                              </span>
                            </td>

                            {/* Recorder */}
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="flex items-center space-x-1.5">
                                <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center border border-slate-200">
                                  <User className="w-3.5 h-3.5 text-slate-500" />
                                </div>
                                <div>
                                  <div className="text-xs font-semibold text-slate-700">{record.recorderName}</div>
                                  <div className="text-[10px] text-slate-400">{record.recorderEmail === "iewchaorakam@gmail.com" ? "Admin ⭐" : "ผู้ใช้"}</div>
                                </div>
                              </div>
                            </td>
                          </motion.tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>

              {/* CSV or JSON Export support for teachers */}
              {records.length > 0 && (
                <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>ข้อมูลทั้งหมดบันทึกอยู่บนฐานข้อมูล Physics M5 อย่างปลอดภัย</span>
                  <button
                    onClick={() => {
                      const csvContent = "data:text/csv;charset=utf-8," 
                        + ["วันเวลา,รหัสนักเรียน,ชื่อ-นามสกุล,เหตุผล,คะแนน,ผู้บันทึก"].join(",") + "\n"
                        + records.map(r => `"${formatDate(r.timestamp)}","${r.studentId}","${r.studentName}","${r.reason}",${r.points},"${r.recorderName}"`).join("\n");
                      const encodedUri = encodeURI(csvContent);
                      const link = document.createElement("a");
                      link.setAttribute("href", encodedUri);
                      link.setAttribute("download", `student_scores_physics_m5_${new Date().toISOString().split('T')[0]}.csv`);
                      document.body.appendChild(link);
                      link.click();
                      document.body.removeChild(link);
                    }}
                    className="flex items-center space-x-1 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg transition-colors font-medium cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>ดาวน์โหลดรายงาน (CSV)</span>
                  </button>
                </div>
              )}

            </div>
          </section>

        </div>

      </main>

      {/* FOOTER */}
      <footer className="bg-white border-t border-slate-200 py-6 mt-12 text-center text-xs text-slate-400">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>© 2026 ระบบคะแนนพฤติกรรมฟิสิกส์ ม.5 (Physics M5) • พัฒนาด้วยเทคโนโลยีคลาวด์ Firebase</p>
          <div className="flex items-center space-x-3 text-indigo-600 font-medium">
            <span className="cursor-pointer hover:underline" onClick={() => setShowConfigGuide(true)}>การตั้งค่า Firebase</span>
            <span>•</span>
            <span className="text-slate-400">Admin Email: iewchaorakam@gmail.com</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
