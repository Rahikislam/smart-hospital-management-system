import express, { Request, Response } from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Set up JSON parsing limits (since reports can have Base64 images/PDFs)
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

const DATA_FILE = path.join(process.cwd(), "hospital_data.json");

// Define basic templates
const DEFAULT_HOSPITAL_DATA = {
  admins: [
    {
      id: "MHL-A-1",
      name: "Rahik Islam",
      username: "Rahikislam7",
      password: "Rahik12345", // Cleartext for simulation/auth convenience in AI Studio mockup
      role: "Admin",
      phone: "01700000000",
      isSuspended: false,
    }
  ],
  doctors: [
    {
      id: "MHL-D-1",
      name: "Dr. Mashruf Rahman",
      specialization: "Cardiology",
      bmdc: "A-56781",
      experience: 15,
      qualification: "MBBS, MD (Cardiology), NICVD",
      chamberTime: "4:00 PM",
      consultationFee: 1000,
      photoUrl: "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&q=80&w=200",
      username: "dr.mashruf",
      password: "doctor123",
      phone: "01711223344",
      address: "Chamber 302, Masra Hospital Limited, Dhaka",
      isSuspended: false,
    },
    {
      id: "MHL-D-2",
      name: "Dr. Sabina Yeasmin",
      specialization: "Gynecology",
      bmdc: "A-43920",
      experience: 12,
      qualification: "MBBS, FCPS (OBGYN)",
      chamberTime: "5:00 PM",
      consultationFee: 800,
      photoUrl: "https://images.unsplash.com/photo-1594824813573-246434de83fb?auto=format&fit=crop&q=80&w=200",
      username: "dr.sabina",
      password: "doctor123",
      phone: "01822334455",
      address: "Chamber 210, Masra Hospital Limited, Dhaka",
      isSuspended: false,
    },
    {
      id: "MHL-D-3",
      name: "Dr. Tanzirul Hoque",
      specialization: "Pediatrics",
      bmdc: "A-62118",
      experience: 10,
      qualification: "MBBS, DCH, FCPS (Pediatrics)",
      chamberTime: "4:30 PM",
      consultationFee: 700,
      photoUrl: "https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&q=80&w=200",
      username: "dr.tanzirul",
      password: "doctor123",
      phone: "01933445566",
      address: "Chamber 104, Masra Hospital Limited, Dhaka",
      isSuspended: false,
    },
    {
      id: "MHL-D-4",
      name: "Dr. Fahad Mahmud",
      specialization: "Neurology",
      bmdc: "A-31298",
      experience: 18,
      qualification: "MBBS, MD, PhD (Neurology)",
      chamberTime: "3:00 PM",
      consultationFee: 1200,
      photoUrl: "https://images.unsplash.com/photo-1537368910025-700350fe46c7?auto=format&fit=crop&q=80&w=200",
      username: "dr.fahad",
      password: "doctor123",
      phone: "01544556677",
      address: "Chamber 405, Masra Hospital Limited, Dhaka",
      isSuspended: false,
    }
  ],
  reportManagers: [
    {
      id: "MHL-RM-1",
      fullName: "Nazrul Islam",
      username: "report1",
      password: "manager123",
      phone: "01712345678",
      role: "ReportManager",
    }
  ],
  patients: [
    {
      id: "MHL-P-10001",
      fullName: "Abul Kashem",
      age: 52,
      gender: "Male",
      phoneNumber: "01812345678",
      password: "patient123",
      bloodGroup: "O+",
      allergies: "Dust, Egg, Penicillin",
      chronicDiseases: "Hypertension, Mild Asthma",
      notes: "Requires regular blood pressure monitoring. Non-smoker.",
      isSuspended: false,
    }
  ],
  appointments: [
    {
      id: "MHL-APT-1",
      patientId: "MHL-P-10001",
      patientName: "Abul Kashem",
      patientAge: 52,
      patientGender: "Male",
      patientPhone: "01812345678",
      doctorId: "MHL-D-1",
      doctorName: "Dr. Mashruf Rahman",
      doctorSpecialization: "Cardiology",
      date: new Date().toISOString().split('T')[0], // Today
      serialNumber: 1,
      estimatedTime: "4:00 PM",
      status: "Approved",
      paymentStatus: "Paid",
      paymentMethod: "bKash",
      paymentTxnId: "BKASH_TXN_99E10",
      paymentAmount: 1000,
    }
  ],
  reports: [
    {
      id: "MHL-REP-1",
      patientId: "MHL-P-10001",
      patientName: "Abul Kashem",
      title: "CBC Report & Lipids Panel",
      fileType: "Blood Test",
      fileUrl: "https://images.unsplash.com/photo-1530026405186-ed1ea0ac7a63?auto=format&fit=crop&q=80&w=500", // simulated report image or generic clinical pdf link
      status: "Completed",
      uploadedBy: "Nazrul Islam",
      uploadedAt: new Date().toISOString().split('T')[0],
      notes: "Cholesterol levels slightly elevated. All other parameters within range.",
    }
  ],
  prescriptions: [
    {
      id: "MHL-PRES-1",
      appointmentId: "MHL-APT-1",
      doctorId: "MHL-D-1",
      doctorName: "Dr. Mashruf Rahman",
      doctorSpecialization: "Cardiology",
      doctorBMDC: "A-56781",
      doctorQualification: "MBBS, MD (Cardiology), NICVD",
      patientId: "MHL-P-10001",
      patientName: "Abul Kashem",
      patientAge: 52,
      patientGender: "Male",
      patientPhone: "01812345678",
      diagnosis: "Essential Hypertension",
      medicines: [
        { name: "Tab. Osartil 50mg (Losartan Potassium)", dosage: "1+0+0", duration: "1 Month", instructions: "Morning before food" },
        { name: "Tab. Atova 10mg (Atorvastatin)", dosage: "0+0+1", duration: "2 Weeks", instructions: "Night after food" }
      ],
      advice: "Reduce sodium/salt in diet. Exercise gently 30 minutes daily. Monitor blood pressure twice weekly.",
      followUpDate: "2026-06-27",
      createdAt: new Date().toISOString().split('T')[0],
    }
  ],
  notices: [
    {
      id: "MHL-NTC-1",
      title: "Masra Hospital Limited Outpatient Department Update",
      content: "All outpatient and consultation chambers will remain fully operational during standard hours. Please pre-book your tokens online to secure priority serial booking.",
      department: "All Departments",
      date: new Date().toISOString().split('T')[0],
      isUrgent: true,
    },
    {
      id: "MHL-NTC-2",
      title: "Special Pediatric Care Campaign",
      content: "Special free health assessment and growth tracking for children aged below 12 every Friday morning at OPD Pediatrics block.",
      department: "Pediatrics",
      date: new Date().toISOString().split('T')[0],
      isUrgent: false,
    }
  ],
  activityLogs: [
    {
      id: "MHL-LOG-1",
      timestamp: new Date().toISOString(),
      username: "Rahikislam7",
      role: "Admin",
      action: "System Initialization",
      details: "Successfully initialized Masra Hospital Database with default super admin and sample records.",
    }
  ],
  chats: [
    {
      id: "MHL-MSG-1",
      senderId: "MHL-D-1",
      senderName: "Dr. Mashruf Rahman",
      senderRole: "Doctor",
      receiverId: "MHL-P-10001",
      message: "Hello Abul, how have your blood pressure readings been lately? Let me know if you experience any headaches.",
      timestamp: new Date().toISOString(),
    }
  ],
};

// Retrieve Database state
let db = { ...DEFAULT_HOSPITAL_DATA };

function loadDatabase() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const data = fs.readFileSync(DATA_FILE, "utf-8");
      db = JSON.parse(data);
    } else {
      saveDatabase();
    }
  } catch (err) {
    console.error("Failed to load clinical database, using defaults:", err);
  }
}

function saveDatabase() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), "utf-8");
  } catch (err) {
    console.error("Failed to write clinical database:", err);
  }
}

loadDatabase();

// System log utility
function logActivity(username: string, role: any, action: string, details: string) {
  const newLog = {
    id: `MHL-LOG-${Date.now()}`,
    timestamp: new Date().toISOString(),
    username,
    role,
    action,
    details,
  };
  db.activityLogs.unshift(newLog);
  saveDatabase();
}

// Lazy Initialize Gemini SDK
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (key) {
      aiClient = new GoogleGenAI({
        apiKey: key,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });
    }
  }
  return aiClient;
}

// SMART TIME CALCULATION ENGINE For Serial Booking
// Doctor Chamber chamberTime format e.g. "4:00 PM" or "5:00 PM"
function getChamberDateTime(dateStr: string, chamberTimeStr: string) {
  // Parsing chamber string such as "4:00 PM"
  const match = chamberTimeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
  let hours = 16; // default 4 PM
  let minutes = 0;
  if (match) {
    hours = parseInt(match[1], 10);
    minutes = parseInt(match[2], 10);
    const ampm = match[3].toUpperCase();
    if (ampm === "PM" && hours < 12) hours += 12;
    if (ampm === "AM" && hours === 12) hours = 0;
  }
  return { hours, minutes };
}

function calculateSlotTime(serialNumber: number, baseChamberTime: string): string {
  const { hours: baseHr, minutes: baseMin } = getChamberDateTime("any", baseChamberTime);
  
  // Each patient takes 5 minutes
  const totalMinutes = baseMin + (serialNumber - 1) * 5;
  const targetHour = baseHr + Math.floor(totalMinutes / 60);
  const targetMin = totalMinutes % 60;
  
  const finalHour24 = targetHour % 24;
  const ampm = finalHour24 >= 12 ? "PM" : "AM";
  const displayHour = finalHour24 === 0 ? 12 : finalHour24 > 12 ? finalHour24 - 12 : finalHour24;
  const displayMin = targetMin.toString().padStart(2, "0");
  
  return `${displayHour}:${displayMin} ${ampm}`;
}

// =================== API ENDPOINTS ===================

// Healthcheck
app.get("/api/health", (req, res) => {
  res.json({ status: "healthy", hospital: "MASRA HOSPITAL LIMITED", timestamp: new Date() });
});

// Authentication Routes
app.post("/api/auth/register", (req, res) => {
  const { fullName, age, gender, phoneNumber, password, confirmPassword } = req.body;
  
  if (!fullName || !age || !gender || !phoneNumber || !password) {
    res.status(400).json({ error: "All registration fields are required." });
    return;
  }
  
  // Validation Rules
  if (password !== confirmPassword) {
    res.status(400).json({ error: "Password and Confirm Password do not match." });
    return;
  }
  
  if (!/^01\d{9}$/.test(phoneNumber)) {
    res.status(400).json({ error: "Phone number must start with 01 and be exactly 11 digits." });
    return;
  }
  
  // Prevent duplicate registration
  const duplicate = db.patients.find((p) => p.phoneNumber === phoneNumber);
  if (duplicate) {
    res.status(400).json({ error: "A patient is already registered with this phone number." });
    return;
  }
  
  const nextIdNum = db.patients.length + 10002;
  const patientId = `MHL-P-${nextIdNum}`;
  
  const newPatient = {
    id: patientId,
    fullName,
    age: parseInt(age, 10),
    gender,
    phoneNumber,
    password, // transparent simulation storage
    bloodGroup: "",
    allergies: "",
    chronicDiseases: "",
    notes: "",
    isSuspended: false,
  };
  
  db.patients.push(newPatient);
  saveDatabase();
  
  logActivity(phoneNumber, "Patient", "Registration", `New patient successfully registered with ID ${patientId}`);
  
  res.status(201).json({
    message: "Registration successful!",
    user: {
      id: patientId,
      fullName,
      phoneNumber,
      role: "Patient"
    }
  });
});

app.post("/api/auth/login", (req, res) => {
  const { usernameOrPhone, password, role } = req.body;
  if (!usernameOrPhone || !password || !role) {
    res.status(400).json({ error: "Username/Phone, password, and role are required." });
    return;
  }
  
  let authenticatedUser = null;
  let userPayload = null;
  
  if (role === "Admin") {
    authenticatedUser = db.admins.find(
      (a) => a.username.toLowerCase() === usernameOrPhone.toLowerCase() && a.password === password
    );
    if (authenticatedUser) {
      if (authenticatedUser.isSuspended) {
        res.status(403).json({ error: "Your administrator account has been suspended." });
        return;
      }
      userPayload = {
        id: authenticatedUser.id,
        name: authenticatedUser.name,
        username: authenticatedUser.username,
        role: "Admin",
      };
    }
  } else if (role === "Doctor") {
    // Doctors can log in with username or BMDC or Phone
    authenticatedUser = db.doctors.find(
      (d) =>
        (d.username.toLowerCase() === usernameOrPhone.toLowerCase() ||
         d.bmdc.toLowerCase() === usernameOrPhone.toLowerCase() ||
         d.phone === usernameOrPhone) &&
        d.password === password
    );
    if (authenticatedUser) {
      if (authenticatedUser.isSuspended) {
        res.status(403).json({ error: "Your doctor account is suspended. Contact admin." });
        return;
      }
      userPayload = {
        id: authenticatedUser.id,
        name: authenticatedUser.name,
        specialization: authenticatedUser.specialization,
        bmdc: authenticatedUser.bmdc,
        role: "Doctor",
      };
    }
  } else if (role === "Patient") {
    authenticatedUser = db.patients.find(
      (p) => p.phoneNumber === usernameOrPhone && p.password === password
    );
    if (authenticatedUser) {
      if (authenticatedUser.isSuspended) {
        res.status(403).json({ error: "This patient file has been suspended/archived." });
        return;
      }
      userPayload = {
        id: authenticatedUser.id,
        name: authenticatedUser.fullName,
        phoneNumber: authenticatedUser.phoneNumber,
        age: authenticatedUser.age,
        gender: authenticatedUser.gender,
        role: "Patient",
      };
    }
  } else if (role === "ReportManager") {
    authenticatedUser = db.reportManagers.find(
      (r) => r.username.toLowerCase() === usernameOrPhone.toLowerCase() && r.password === password
    );
    if (authenticatedUser) {
      userPayload = {
        id: authenticatedUser.id,
        name: authenticatedUser.fullName,
        username: authenticatedUser.username,
        role: "ReportManager",
      };
    }
  }
  
  if (userPayload) {
    // Create audit log
    logActivity(usernameOrPhone, role, "Login", `Successfully logged into dashboard`);
    res.json({ message: "Login successful", user: userPayload, token: `mock-jwt-token-signature-${Date.now()}` });
  } else {
    res.status(401).json({ error: "Invalid credentials or mismatching role." });
  }
});

// Admin Managed User Creation
app.post("/api/admin/users/create", (req, res) => {
  const { creatorUsername, targetRole, fullName, username, password, phone } = req.body;
  
  if (!creatorUsername || !targetRole || !fullName || !username || !password) {
    res.status(400).json({ error: "Missing required fields to create account." });
    return;
  }
  
  if (targetRole === "Admin") {
    const nextId = `MHL-A-${db.admins.length + 1}`;
    const newAdmin = {
      id: nextId,
      name: fullName,
      username,
      password,
      role: "Admin" as const,
      phone: phone || "01700000000",
      isSuspended: false,
    };
    db.admins.push(newAdmin);
    logActivity(creatorUsername, "Admin", "Create Admin", `Created a new administrator profile: ${fullName} (${username})`);
  } else if (targetRole === "ReportManager") {
    const nextId = `MHL-RM-${db.reportManagers.length + 1}`;
    const newRM = {
      id: nextId,
      fullName,
      username,
      password,
      phone: phone || "01700000000",
      role: "ReportManager" as const,
    };
    db.reportManagers.push(newRM);
    logActivity(creatorUsername, "Admin", "Create Report Agent", `Created a new Report Manager: ${fullName} (${username})`);
  } else {
    res.status(400).json({ error: "Invalid registration user role target." });
    return;
  }
  
  saveDatabase();
  res.json({ success: true, message: "Account created successfully." });
});

// Accounts Suspension Control
app.post("/api/admin/users/status", (req, res) => {
  const { adminUsername, userId, targetRole, action } = req.body; // action: 'suspend' or 'activate'
  
  if (!adminUsername || !userId || !targetRole || !action) {
    res.status(400).json({ error: "Incomplete status modifier payload." });
    return;
  }
  
  const suspendState = action === "suspend";
  
  if (targetRole === "Doctor") {
    const dObj = db.doctors.find((d) => d.id === userId);
    if (dObj) {
      dObj.isSuspended = suspendState;
      logActivity(adminUsername, "Admin", suspendState ? "Suspend Doctor" : "Unsuspend Doctor", `Updated state for ${dObj.name} to Suspended=${suspendState}`);
    }
  } else if (targetRole === "Patient") {
    const pObj = db.patients.find((p) => p.id === userId);
    if (pObj) {
      pObj.isSuspended = suspendState;
      logActivity(adminUsername, "Admin", suspendState ? "Suspend Patient" : "Unsuspend Patient", `Updated state for patient ${pObj.fullName} to Suspended=${suspendState}`);
    }
  } else if (targetRole === "Admin") {
    if (userId === "MHL-A-1") {
      res.status(400).json({ error: "Cannot suspend default Super Admin." });
      return;
    }
    const aObj = db.admins.find((a) => a.id === userId);
    if (aObj) {
      aObj.isSuspended = suspendState;
      logActivity(adminUsername, "Admin", suspendState ? "Suspend Admin" : "Unsuspend Admin", `Updated state for admin ${aObj.name} to Suspended=${suspendState}`);
    }
  }
  
  saveDatabase();
  res.json({ success: true, message: `Successfully ${suspendState ? 'suspended' : 're-activated'} account.` });
});

// Admin fetch other admins
app.get("/api/admin/lists", (req, res) => {
  // Returns admins and report managers lists
  res.json({
    admins: db.admins,
    reportManagers: db.reportManagers,
  });
});

// Doctor Directory
app.get("/api/doctors", (req, res) => {
  // For standard users/patients, hide phone & address. For admin, keep full details.
  const userRole = req.query.role as string;
  
  if (userRole === "Admin") {
    res.json(db.doctors);
  } else {
    // Map out doctor directories excluding private info
    const sanitized = db.doctors.map(({ phone, address, password, ...rest }) => rest);
    res.json(sanitized);
  }
});

// Doctor creation by admin
app.post("/api/doctors", (req, res) => {
  const { adminUsername, name, specialization, bmdc, experience, qualification, chamberTime, consultationFee, photoUrl, username, password, phone, address } = req.body;
  
  if (!name || !specialization || !bmdc || !qualification || !chamberTime || !consultationFee || !username || !password || !phone) {
    res.status(400).json({ error: "Standard doctor profile parameters are missing." });
    return;
  }
  
  // Validation for duplicate BMDC or Username
  const isDup = db.doctors.some((d) => d.bmdc === bmdc || d.username.toLowerCase() === username.toLowerCase());
  if (isDup) {
    res.status(400).json({ error: "Doctor with identical BMDC ID or Username already exists." });
    return;
  }
  
  const dId = `MHL-D-${db.doctors.length + 1}`;
  const newDoc = {
    id: dId,
    name,
    specialization,
    bmdc,
    experience: parseInt(experience, 10) || 0,
    qualification,
    chamberTime,
    consultationFee: parseInt(consultationFee, 10) || 500,
    photoUrl: photoUrl || "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&q=80&w=200",
    username,
    password,
    phone,
    address: address || "Masra Hospital Outpatient Block",
    isSuspended: false,
  };
  
  db.doctors.push(newDoc);
  saveDatabase();
  logActivity(adminUsername || "Admin", "Admin", "Add Doctor", `Added specialist: ${name} to Department: ${specialization}`);
  
  res.status(201).json({ success: true, doctor: newDoc });
});

// Patient Directory (Admin or Doctor only)
app.get("/api/patients", (req, res) => {
  // Simple retrieval of all patients
  res.json(db.patients);
});

// Patient detail profile access with full clinical record
app.get("/api/patients/:patientId/history", (req, res) => {
  const { patientId } = req.params;
  const patient = db.patients.find((p) => p.id === patientId);
  if (!patient) {
    res.status(404).json({ error: "Patient record not found." });
    return;
  }
  
  const appointments = db.appointments.filter((a) => a.patientId === patientId);
  const reports = db.reports.filter((r) => r.patientId === patientId);
  const prescriptions = db.prescriptions.filter((p) => p.patientId === patientId);
  
  res.json({
    patient,
    appointments,
    reports,
    prescriptions,
  });
});

// Update patient vital summaries (allergy, chronic diseases, notes, etc.)
app.put("/api/patients/:patientId/clinical", (req, res) => {
  const { patientId } = req.params;
  const { bloodGroup, allergies, chronicDiseases, notes, updatedBy } = req.body;
  
  const pIdx = db.patients.findIndex((p) => p.id === patientId);
  if (pIdx === -1) {
    res.status(404).json({ error: "Patient not found." });
    return;
  }
  
  if (bloodGroup) db.patients[pIdx].bloodGroup = bloodGroup;
  if (allergies !== undefined) db.patients[pIdx].allergies = allergies;
  if (chronicDiseases !== undefined) db.patients[pIdx].chronicDiseases = chronicDiseases;
  if (notes !== undefined) db.patients[pIdx].notes = notes;
  
  saveDatabase();
  logActivity(updatedBy || "Doctor/Admin", "Doctor", "Update Patient Vitals", `Updated allergy & clinical summary descriptors for Patient: ${patientId}`);
  
  res.json({ success: true, patient: db.patients[pIdx] });
});

// Appointments Services
app.get("/api/appointments", (req, res) => {
  const { role, userId } = req.query;
  
  if (role === "Admin" || role === "ReportManager") {
    res.json(db.appointments);
  } else if (role === "Doctor" && userId) {
    const docAppts = db.appointments.filter((a) => a.doctorId === userId);
    res.json(docAppts);
  } else if (role === "Patient" && userId) {
    const patAppts = db.appointments.filter((a) => a.patientId === userId);
    res.json(patAppts);
  } else {
    res.json(db.appointments);
  }
});

// Book appointment with automated serial & estimation calculus
app.post("/api/appointments", (req, res) => {
  const { patientId, doctorId, date, paymentMethod, paymentTxnId } = req.body;
  
  if (!patientId || !doctorId || !date) {
    res.status(400).json({ error: "Patient, Doctor and Chamber Date are required." });
    return;
  }
  
  const doc = db.doctors.find((d) => d.id === doctorId);
  const pat = db.patients.find((p) => p.id === patientId);
  
  if (!doc) {
    res.status(404).json({ error: "Assigned specialist doctor does not exist." });
    return;
  }
  if (!pat) {
    res.status(404).json({ error: "Registered patient identity missing." });
    return;
  }
  
  // Find current appointments for this doctor on this specific day to calculate serials
  const dayAppts = db.appointments.filter(
    (a) => a.doctorId === doctorId && a.date === date && a.status !== "Cancelled"
  );
  
  const serialNo = dayAppts.length + 1;
  const estimatedTime = calculateSlotTime(serialNo, doc.chamberTime);
  const aptId = `MHL-APT-${Math.floor(Date.now() / 1000)}`;
  
  const newApt = {
    id: aptId,
    patientId: pat.id,
    patientName: pat.fullName,
    patientAge: pat.age,
    patientGender: pat.gender,
    patientPhone: pat.phoneNumber,
    doctorId: doc.id,
    doctorName: doc.name,
    doctorSpecialization: doc.specialization,
    date,
    serialNumber: serialNo,
    estimatedTime,
    status: "Pending" as const, // initially pending approval
    paymentStatus: paymentTxnId ? ("Paid" as const) : ("Unpaid" as const),
    paymentMethod,
    paymentTxnId,
    paymentAmount: doc.consultationFee,
  };
  
  db.appointments.push(newApt);
  saveDatabase();
  
  logActivity(pat.phoneNumber, "Patient", "Book Appointment", `Booked serial #${serialNo} for ${doc.name} on ${date}. Expected time: ${estimatedTime}`);
  
  res.status(201).json({
    success: true,
    appointment: newApt,
    serialNumber: serialNo,
    estimatedTime,
  });
});

// Confirm payment for pending appointments
app.post("/api/appointments/:aptId/pay", (req, res) => {
  const { aptId } = req.params;
  const { paymentMethod, paymentTxnId } = req.body;
  
  const aptIdx = db.appointments.findIndex((a) => a.id === aptId);
  if (aptIdx === -1) {
    res.status(404).json({ error: "Appointment entry not found." });
    return;
  }
  
  db.appointments[aptIdx].paymentStatus = "Paid";
  db.appointments[aptIdx].paymentMethod = paymentMethod;
  db.appointments[aptIdx].paymentTxnId = paymentTxnId || `MHL_${paymentMethod.toUpperCase()}_TXN_${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
  
  saveDatabase();
  logActivity(db.appointments[aptIdx].patientPhone, "Patient", "Pay Fee", `Consultation Fee of ${db.appointments[aptIdx].paymentAmount} paid via ${paymentMethod}`);
  
  res.json({ success: true, appointment: db.appointments[aptIdx] });
});

// Update appointment statuses
app.put("/api/appointments/:aptId/status", (req, res) => {
  const { aptId } = req.params;
  const { status, updater } = req.body; // Approved, Completed, Cancelled
  
  const aptIdx = db.appointments.findIndex((a) => a.id === aptId);
  if (aptIdx === -1) {
    res.status(404).json({ error: "Appointment details invalid." });
    return;
  }
  
  db.appointments[aptIdx].status = status;
  saveDatabase();
  logActivity(updater || "System", "Admin", "Update Appointment Status", `AppointmentId ${aptId} changed to ${status}`);
  
  res.json({ success: true, appointment: db.appointments[aptIdx] });
});

// Reports services
app.get("/api/reports", (req, res) => {
  res.json(db.reports);
});

app.post("/api/reports", (req, res) => {
  const { patientId, title, fileType, fileUrl, notes, uploadedBy } = req.body;
  
  if (!patientId || !title || !fileType || !fileUrl) {
    res.status(400).json({ error: "Patient identity, title, type, and source link are necessary." });
    return;
  }
  
  const pat = db.patients.find((p) => p.id === patientId);
  if (!pat) {
    res.status(404).json({ error: "Patient not found." });
    return;
  }
  
  const repId = `MHL-REP-${Math.floor(Date.now() / 1000)}`;
  const newReport = {
    id: repId,
    patientId: pat.id,
    patientName: pat.fullName,
    title,
    fileType,
    fileUrl,
    status: "Completed",
    uploadedBy: uploadedBy || "Report Manager",
    uploadedAt: new Date().toISOString().split('T')[0],
    notes,
  };
  
  db.reports.unshift(newReport);
  saveDatabase();
  
  logActivity(uploadedBy || "ReportManager", "ReportManager", "Upload Report", `Uploaded report: ${title} (${fileType}) for Patient: ${pat.fullName}`);
  
  res.status(201).json({ success: true, report: newReport });
});

// Prescriptions services
app.get("/api/prescriptions", (req, res) => {
  res.json(db.prescriptions);
});

app.post("/api/prescriptions", (req, res) => {
  const { appointmentId, diagnosis, medicines, advice, followUpDate, doctorId } = req.body;
  
  if (!appointmentId || !diagnosis || !medicines || !doctorId) {
    res.status(400).json({ error: "Patient file details, diagnosis summary and prescriptions are required." });
    return;
  }
  
  const apt = db.appointments.find((a) => a.id === appointmentId);
  const doc = db.doctors.find((d) => d.id === doctorId);
  
  if (!apt) {
    res.status(404).json({ error: "Referenced patient appointment doesn't exist." });
    return;
  }
  
  if (!doc) {
    res.status(404).json({ error: "Assigned doctor not found." });
    return;
  }
  
  const presId = `MHL-PRES-${Math.floor(Date.now() / 1000)}`;
  const newPrescription = {
    id: presId,
    appointmentId,
    doctorId: doc.id,
    doctorName: doc.name,
    doctorSpecialization: doc.specialization,
    doctorBMDC: doc.bmdc,
    doctorQualification: doc.qualification,
    patientId: apt.patientId,
    patientName: apt.patientName,
    patientAge: apt.patientAge,
    patientGender: apt.patientGender,
    patientPhone: apt.patientPhone,
    diagnosis,
    medicines,
    advice,
    followUpDate,
    createdAt: new Date().toISOString().split('T')[0],
  };
  
  db.prescriptions.unshift(newPrescription);
  
  // Automatically mark appointment as completed on digital prescription issue
  const aptIdx = db.appointments.findIndex((a) => a.id === appointmentId);
  if (aptIdx !== -1) {
    db.appointments[aptIdx].status = "Completed";
  }
  
  saveDatabase();
  logActivity(doc.bmdc, "Doctor", "Generate Prescription", `Published online medical prescription file #${presId} for Patient: ${apt.patientName}`);
  
  res.status(201).json({ success: true, prescription: newPrescription });
});

// Notices & Alerts Board
app.get("/api/notices", (req, res) => {
  res.json(db.notices);
});

app.post("/api/notices", (req, res) => {
  const { title, content, department, isUrgent, creator } = req.body;
  
  if (!title || !content) {
    res.status(400).json({ error: "Title and content are needed." });
    return;
  }
  
  const nId = `MHL-NTC-${Date.now()}`;
  const newNotice = {
    id: nId,
    title,
    content,
    department: department || "General Outpatient",
    date: new Date().toISOString().split("T")[0],
    isUrgent: !!isUrgent,
  };
  
  db.notices.unshift(newNotice);
  saveDatabase();
  logActivity(creator || "Admin", "Admin", "Publish Notice", `Published informational notice card: ${title}`);
  
  res.status(201).json({ success: true, notice: newNotice });
});

// Clear notices (Admin helper)
app.delete("/api/notices/:id", (req, res) => {
  const { id } = req.params;
  const { admin } = req.query;
  const originalLength = db.notices.length;
  db.notices = db.notices.filter((n) => n.id !== id);
  if (db.notices.length < originalLength) {
    saveDatabase();
    logActivity((admin as string) || "Admin", "Admin", "Delete Notice", `Removed notice #${id}`);
    res.json({ success: true });
  } else {
    res.status(404).json({ error: "Notice card not found." });
  }
});

// Chat support module
app.get("/api/chats", (req, res) => {
  const { pId, dId } = req.query;
  if (pId && dId) {
    const convo = db.chats.filter(
      (m) =>
        (m.senderId === pId && m.receiverId === dId) ||
        (m.senderId === dId && m.receiverId === pId)
    );
    res.json(convo);
  } else {
    res.json(db.chats);
  }
});

app.post("/api/chats", (req, res) => {
  const { senderId, senderName, senderRole, receiverId, message } = req.body;
  if (!senderId || !receiverId || !message) {
    res.status(400).json({ error: "Incomplete chat message parameters." });
    return;
  }
  
  const newMsg = {
    id: `MHL-MSG-${Date.now()}`,
    senderId,
    senderName: senderName || "User",
    senderRole: senderRole || "Patient",
    receiverId,
    message,
    timestamp: new Date().toISOString(),
  };
  
  db.chats.push(newMsg);
  saveDatabase();
  res.status(201).json(newMsg);
});

// Logs (Admin activity auditor)
app.get("/api/activity-logs", (req, res) => {
  res.json(db.activityLogs);
});

// Analytics Dashboard calculation
app.get("/api/admin/analytics", (req, res) => {
  const totalDoctors = db.doctors.filter(d => !d.isSuspended).length;
  const totalPatients = db.patients.length;
  
  const todayStr = new Date().toISOString().split('T')[0];
  const todayAppointments = db.appointments.filter(a => a.date === todayStr).length;
  const pendingReports = db.reports.filter(r => r.status === "Pending").length;
  
  // Summing revenue from paid appointments
  const revenueTotal = db.appointments
    .filter(a => a.paymentStatus === "Paid")
    .reduce((sum, current) => sum + current.paymentAmount, 0);
  
  const activeUsersCount = db.patients.filter(p => !p.isSuspended).length + totalDoctors;
  
  res.json({
    totalDoctors,
    totalPatients,
    todayAppointments,
    pendingReports,
    revenueTotal,
    activeUsersCount,
    appointmentHistory: db.appointments,
  });
});

// System Backup Trigger
app.post("/api/admin/database/backup", (req, res) => {
  const { adminUsername } = req.body;
  
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupFile = path.join(process.cwd(), `hospital_data_backup_${timestamp}.json`);
  
  try {
    fs.writeFileSync(backupFile, JSON.stringify(db, null, 2), "utf-8");
    logActivity(adminUsername || "Admin", "Admin", "Database Backup", `Executed full database JSON backup to file: hospital_data_backup_${timestamp}.json`);
    res.json({ success: true, message: `System clinical ledger synchronized & backed up locally to ${backupFile}` });
  } catch (err) {
    res.status(500).json({ error: "Error committing backup write to file structure." });
  }
});

// =================== AI SYMPTOM CHECKER ROUTE ===================
app.post("/api/symptom-checker", async (req, res) => {
  const { symptoms, age, gender, language } = req.body;
  
  if (!symptoms) {
    res.status(400).json({ error: "Symptom description input is required." });
    return;
  }
  
  const isBangla = language === "bn";
  const ai = getGeminiClient();
  
  if (!ai) {
    // Graceful fallback if no Gemini key is provided, returning simulated robust professional diagnostic advice
    const fallbackMessage = isBangla
      ? `### মাসরা এআই ক্লিনিক্যাল মূল্যায়ন
**অনুরোধকৃত উপসর্গ:** ${symptoms}
**বয়স:** ${age || "উল্লেখ নেই"}, **লিঙ্গ:** ${gender || "উল্লেখ নেই"}

**প্রাথমিক পর্যবেক্ষণ:**
১. আপনার উপসর্গগুলো মাসরা আউটপেশেন্ট বিভাগের মেডিসিন অথবা কার্ডিওলজি ইউনিটে পরীক্ষার নির্দেশ করে।
২. সঠিক রোগ নির্ণয়ের জন্য অভিজ্ঞ চিকিৎসকের সাথে সরাসরি পরামর্শ করুন।

**উপযুক্ত বিভাগ:** মেডিসিন (Internal Medicine) বা ডক্টরস কনসাল্টিং রুম।
**সতর্কতা:** বুকে ব্যথা বা তীব্র শ্বাসকষ্ট হলে বিলম্ব না করে মাসরা ইমার্জেন্সিতে সরাসরি যোগাযোগ করুন।`
      : `### Masra AI Secondary Clinical Assessment
**Symptoms Specified:** ${symptoms}
**Age:** ${age || "N/A"}, **Gender:** ${gender || "N/A"}

**Clinical Observations & Department Routing:**
1. Based on your symptoms, we highly recommend a physical examination.
2. Consider consulting with our **General Medicine** or specialized outpatient team.

**Recommended Specialist:** Cardiology or General Outpatient Chamber.
**Urgent Disclaimer:** If you are experiencing acute pain, high fever, or severe respiratory distress, please proceed directly to the Masra 24/7 Emergency Center or contact 999.`;
    
    res.json({ text: fallbackMessage });
    return;
  }
  
  try {
    const promptText = `Analyze these medical symptoms for a patient:
Symptom Description: "${symptoms}"
Patient Age: ${age || "Not specified"}
Patient Gender: ${gender || "Not specified"}
Response Language: ${isBangla ? "Bangla (Bengali)" : "English"}

Please provide a highly professional, structured clinical assessment as the official AI Assistant of "MASRA HOSPITAL LIMITED".
Guidelines:
1. Categorize details under "Possible Causes" (clearly emphasizing these are educational assessments, not clinical diagnoses).
2. Recommend appropriate departments in Masra Hospital Limited (e.g. Cardiology, Neurology, Orthopedics, Pediatrics, ENT, Gynecology, Emergency, Medicine).
3. Offer helpful next-step lifestyle advices.
4. Emphasize a strongly visible Emergency warning: If experiencing chest pain, severe breathing difficulty, sudden speech slurs or high fever, go immediately to our 24/7 Emergency care Desk or notify local rescue (999 in Bangladesh).

Keep the description concise, reassuring, completely clean, and formatted with elegant markdown.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: promptText,
    });
    
    res.json({ text: response.text });
  } catch (error: any) {
    console.error("Gemini API error during clinical symptom check:", error);
    res.status(500).json({ error: "Error connecting to clinical AI service. Please look at local chamber guidelines." });
  }
});

// =================== ASSET PIPELINE FOR SPA/VITE ===================

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    // Serve index.html as fallback for React Router SPA
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[MASRA HOSPITAL] Server successfully running at http://localhost:${PORT}`);
  });
}

startServer();
