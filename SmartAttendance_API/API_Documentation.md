# Smart Attendance & Exam Sitting System — ASP.NET Web API (Database-First Approach)
## Complete Technical Documentation & Frontend Integration Guide

---

## 1. Executive Summary & Architecture Overview

Yeh project **Smart Attendance System & Exam Sitting App** ke liye aik complete, beginner-friendly **ASP.NET Web API (.NET Framework 4.7.2)** solution hai jissay **Database-First Approach (Entity Framework 6)** par convert kiya gaya hai.

### Key Highlights:
1. **Zero Raw SQL Queries**: 
   - Purani API mein ADO.NET (`SqlCommand`, `SqlDataReader`, `DbHelper`) aur raw queries use ho rahi theen.
   - Nayi API mein **100% Entity Framework 6 (LINQ to Entities)** use kiya gaya hai. Saara data retrieval aur updates pure LINQ (`db.Students.FirstOrDefault(...)`, `join`, `db.SaveChanges()`) ke zariye hota hai.
2. **Zero DTOs (Beginner-Friendly & Simple)**:
   - DTOs (Data Transfer Objects) ko mukammal tor par khatam kar diya gaya hai.
   - Controllers mein seedha `JObject data` ya Entity models use hotay hain. Har beginner student code ko aik nazar mein asani say samajh sakta hai.
3. **Dual-Teacher Co-Teaching Support**:
   - Section table mein `Tid` (Senior Teacher) aur `Assistant_Tid` (Junior Lecturer / Lab Assistant) dono support hain.
   - Dono teachers timetable mein apna lecture dekh saktay hain aur independently attendance mark kar saktay hain.
4. **7-Day Attendance Locking Rule & Pre-Lock Warnings**:
   - 7 din say puraani class ki attendance permanently Lock ho jati hai.
   - Day 4 say Day 6 ke doran teacher ko warning notification milti hai (`GET /api/teacher/{id}/lock-warnings`).
5. **Exact Same Functionality & Endpoints**:
   - Purani API ke tamam URL routes aur JSON response formats bilkul same hain taake frontend baghair kisi maslay ke connect ho sakay.

---

## 2. Solution Directory Structure

```
D:\API's\
│
├── App_Start\
│   └── WebApiConfig.cs             <-- CORS, Attribute Routing, JSON Settings
│
├── Controllers\
│   ├── AuthController.cs           <-- Login aur Registration (Student, Teacher, Admin)
│   ├── StudentController.cs        <-- Timetable, Notifications, Datesheet
│   ├── TeacherController.cs        <-- Timetable, Missed Classes, Cancel, Recheck, Swap, Lock Warnings
│   ├── AttendanceController.cs     <-- Mark Attendance, Reports, Updates, Photo Proof Upload
│   ├── SessionController.cs        <-- Academic Sessions (Fall 2026, Spring 2026, etc.)
│   ├── RequestController.cs        <-- Student Attendance Recheck Requests
│   └── AdminController.cs          <-- CSV Bulk Uploads, Data Clear, Admin Reports
│
├── Models\
│   ├── AppDbContext.cs             <-- EF Database First Context
│   ├── Admin.cs                    <-- Admin table model
│   ├── Student.cs                  <-- Student table model
│   ├── Teacher.cs                  <-- Teacher table model
│   ├── Session.cs                  <-- Session table model
│   ├── Course.cs                   <-- Course table model
│   ├── Section.cs                  <-- Section table model (with Assistant_Tid)
│   ├── TimeTable.cs                <-- TimeTable table model
│   ├── Enrollment.cs               <-- Enrollment table model
│   ├── Attendance.cs               <-- Attendance table model
│   ├── AttendanceProof.cs          <-- AttendanceProof table model (Photo upload)
│   ├── RecheckRequest.cs           <-- RecheckRequest table model
│   ├── CancelledClass.cs           <-- CancelledClass table model
│   ├── Notification.cs             <-- Notification table model
│   ├── SwapRequest.cs              <-- SwapRequest table model
│   └── DateSheet.cs                <-- DateSheet table model
│
├── packages\                       <-- EF6, Web API, Newtonsoft.Json packages
├── Global.asax                     <-- Application entry
├── Global.asax.cs                  <-- Config initialization
├── Web.config                      <-- Connection string & server config
├── SmartAttendance_API.csproj      <-- Visual Studio C# Project File
├── SmartAttendance_API.sln         <-- Visual Studio Solution File
└── API_Documentation.md            <-- Yeh complete guide
```

---

## 3. Database Context & Models (`AppDbContext.cs`)

Database connection string `Web.config` mein configure hai:
```xml
<add name="DefaultConnection" 
     connectionString="Data Source=DESKTOP-Q3B35EP;Initial Catalog=SmartAttendanceSystem_DB;User ID=sa;Password=123;MultipleActiveResultSets=True" 
     providerName="System.Data.SqlClient" />
```

`AppDbContext.cs` Entity Framework ka core context hai:
```csharp
public class AppDbContext : DbContext
{
    public AppDbContext() : base("name=DefaultConnection")
    {
        this.Configuration.LazyLoadingEnabled = false;
        this.Configuration.ProxyCreationEnabled = false;
    }

    public DbSet<Admin> Admins { get; set; }
    public DbSet<Student> Students { get; set; }
    public DbSet<Teacher> Teachers { get; set; }
    public DbSet<Session> Sessions { get; set; }
    public DbSet<Course> Courses { get; set; }
    public DbSet<Section> Sections { get; set; }
    public DbSet<TimeTable> TimeTables { get; set; }
    public DbSet<Enrollment> Enrollments { get; set; }
    public DbSet<Attendance> Attendances { get; set; }
    public DbSet<AttendanceProof> AttendanceProofs { get; set; }
    public DbSet<RecheckRequest> RecheckRequests { get; set; }
    public DbSet<CancelledClass> CancelledClasses { get; set; }
    public DbSet<Notification> Notifications { get; set; }
    public DbSet<SwapRequest> SwapRequests { get; set; }
    public DbSet<DateSheet> DateSheets { get; set; }
}
```

---

## 4. In-Depth Controllers & API Endpoints Detail

---

### A. AuthController (`Controllers/AuthController.cs`)

Handle karta hai user Authentication (Login aur Registration) ko.

#### 1. `POST api/auth/login`
- **Purpose**: Student, Teacher, ya Admin ko login karta hai.
- **Request Body (JSON)**:
  ```json
  {
    "Email": "shahzaibshah1@biit.edu.pk",
    "Password": "Student@001",
    "Role": "student"
  }
  ```
- **Code Execution Flow**:
  1. Input JSON say `Email`, `Password`, aur `Role` extract hoti hai.
  2. Role ke mutabiq Entity Framework se query chalti hai:
     - Student: `db.Students.FirstOrDefault(s => s.Email == email)`
     - Teacher: `db.Teachers.FirstOrDefault(t => t.Email == email)`
     - Admin: `db.Admins.FirstOrDefault(a => a.Email == email)`
  3. Agar user nahi milta to `EMAIL NOT FOUND` return hota hai.
  4. Agar password match na ho to `401 Unauthorized` (`Wrong Password`) return hota hai.
  5. Match hone par user object return hota hai:
- **Response (200 OK)**:
  ```json
  {
    "message": "Login successful",
    "user": {
      "id": 202601,
      "name": "Shahzaib Shah",
      "email": "shahzaibshah1@biit.edu.pk",
      "role": "student"
    }
  }
  ```

#### 2. `POST api/auth/register`
- **Purpose**: Naya user register karta hai.
- **Request Body (JSON)**:
  ```json
  {
    "Name": "Ali Raza",
    "Email": "aliraza@biit.edu.pk",
    "Password": "123",
    "Role": "student"
  }
  ```
- **Code Execution Flow**:
  1. Checks if email already exists using `.Any(x => x.Email == email)`.
  2. Generates new ID and inserts using `db.Students.Add(...)` / `db.Teachers.Add(...)`.
  3. `db.SaveChanges()` saves to database.

---

### B. StudentController (`Controllers/StudentController.cs`)

Student portal ke features ko handle karta hai.

#### 1. `GET api/student/{id}/timetable?day={day}`
- **Purpose**: Student ka weekly timetable ya kisi specific din (e.g. `Monday`) ka schedule deta hai.
- **Example URL**: `GET http://localhost:8080/api/student/202601/timetable?day=Monday`
- **Code Execution Flow**:
  1. LINQ query Enrollments table mein student ke `sid` ko Section, Course, Teacher, TimeTable aur Session ke sath join karti hai.
  2. Agar `day` query parameter pass kiya ho to filter `.Where(x => x.Day == day)` apply hota hai.
- **Response (200 OK)**:
  ```json
  [
    {
      "Id": 82,
      "Subject": "Discrete Mathematics",
      "TeacherName": "Mr. Ali",
      "Section": "BSCS-1A",
      "Time": "08:30 AM - 10:00 AM",
      "Day": "Monday",
      "Room": "LT-14",
      "SecId": 82,
      "Active": false,
      "SessionName": "Fall 2026",
      "SessionId": 7
    }
  ]
  ```

#### 2. `GET api/student/{sid}/notifications`
- **Purpose**: Student ki tamaam notifications (Teacher ki taraf say cancelled classes + Recheck requests ka status) return karta hai.
- **Code Execution Flow**:
  1. `db.RecheckRequests` say pending/approved status nikalta hai.
  2. `db.Notifications` say general alerts nikalta hai.
  3. Dono ko merge karke latest date ke hisaab say sort karke return karta hai.

#### 3. `POST api/student/{sid}/notifications/clear`
- **Purpose**: Notifications list ko clear karta hai.
- **Code Execution Flow**:
  1. `db.Notifications.RemoveRange(...)` notifications ko delete karta hai.
  2. `db.RecheckRequests` ke `is_cleared` field ko `true` mark karta hai.
  3. `db.SaveChanges()`.

#### 4. `GET api/student/{sid}/datesheet`
- **Purpose**: Mid-term / Final exam schedule aur student roll number return karta hai.
- **Response (200 OK)**:
  ```json
  {
    "StudentName": "Shahzaib Shah",
    "RollNo": "BIIT-F22-30202601",
    "Program": "BSCS — 5th Semester",
    "Section": "1A",
    "ExamSession": "Mid-Term — Oct 2026",
    "Datesheet": [
      {
        "Id": 1,
        "PaperName": "Data Structures",
        "CourseCode": "CS-301",
        "Date": "2026-10-02",
        "Timing": "09:00 AM – 11:00 AM",
        "Shift": "Morning",
        "Venue": "LT-1",
        "VenueType": "LT",
        "Block": "Block-A",
        "Invigilator": "Dr. Muhammad Asif",
        "SeatNo": "A-12"
      }
    ]
  }
  ```

---

### C. AttendanceController (`Controllers/AttendanceController.cs`)

Attendance marking, attendance viewing, updates, aur picture proof upload.

#### 1. `POST api/attendance/mark`
- **Purpose**: Teacher class session ki attendance mark karta hai.
- **Request Body (JSON)**:
  ```json
  {
    "SecId": 1,
    "Date": "2026-10-12",
    "Students": [
      { "StudentId": 202601, "Status": "Present" },
      { "StudentId": 202602, "Status": "Absent" }
    ]
  }
  ```
- **Code Execution Flow & 7-Day Lock Rule**:
  1. API check karti hai:
     ```csharp
     int daysDiff = (DateTime.Today - date.Date).Days;
     if (daysDiff > 7) {
         return BadRequest("Attendance is LOCKED. Attendance cannot be marked or updated for classes older than 7 days.");
     }
     ```
  2. Har student ki Enrollment dhoond kar check karta hai ke kya is date par already record mojood hai.
  3. Agar nahi to naya record insert hota hai, agar mojood ho to status update ho jata hai.
  4. `db.SaveChanges()`.

#### 2. `GET api/attendance/student/{id}`
- **Purpose**: Specific student ki tamam subjects ki attendance history nikalta hai.

#### 3. `GET api/attendance/section/{secId}`
- **Purpose**: Teacher/Admin portal ke liye section ki complete attendance report (attendance percentage, total classes, present count, aur students ki roll number format) return karta hai.
- **Roll Number Formatting**: Student ID aur section code say auto-format hota hai (e.g., `SP26-BSSE-257`).

#### 4. `POST api/attendance/update`
- **Purpose**: Kisi specific attendance entry ko update karta hai.
- **Request Body (JSON)**:
  ```json
  {
    "Changes": [
      { "AttId": 1055, "Status": "Present" }
    ]
  }
  ```
- **Lock Check**: 7 din say puranay record ko update hone say rokta hai.

#### 5. `POST api/attendance/proof`
- **Purpose**: Class attendance photo proof upload karta hai (`multipart/form-data`).
- **Form Fields**: `proof` (File), `secId`, `tid`, `date`.
- **Execution Flow**:
  1. Image ko `picture_proof/` folder mein unique timestamp naam se save karta hai.
  2. `AttendanceProof` table mein entry insert karta hai.
  3. `Attendance` table ke `picture_proof` column ko update karta hai.

#### 6. `GET api/attendance/proof/get?secId={secId}&date={date}`
- **Purpose**: Class ki uploaded picture ka relative file path return karta hai.

#### 7. `GET api/attendance/proof/file/{*fileName}`
- **Purpose**: Image file ko directly stream karta hai taake mobile app `Image` component mein picture show ho sakay.

---

### D. TeacherController (`Controllers/TeacherController.cs`)

Teacher portal ki tamam management functionalities.

#### 1. `GET api/teacher/{id}/timetable?day={day}`
- **Purpose**: Teacher ka timetable deta hai.
- **Dual-Teacher Support**: LINQ filter `where s.Tid == id || s.Assistant_Tid == id` dono teachers ko support karta hai.

#### 2. `GET api/teacher/section/{secId}/students`
- **Purpose**: Section ke enrolled students ki list deta hai attendance lene ke liye.

#### 3. `GET api/teacher/{id}/missed`
- **Purpose**: Teacher ki cancelled classes ki history return karta hai.

#### 4. `POST api/class/cancel`
- **Purpose**: Class cancel karta hai aur section ke tamaam enrolled students ko auto-notification bhejta hai.
- **Request Body (JSON)**:
  ```json
  {
    "SecId": 1,
    "Subject": "Web Development",
    "TeacherId": 1001,
    "Date": "2026-10-12"
  }
  ```

#### 5. `GET api/teacher/{id}/pending-count`
- **Purpose**: Pending recheck requests ka count return karta hai (`{ "count": 2 }`).

#### 6. `GET api/teacher/{id}/requests`
- **Purpose**: Teacher ki classes ki pending recheck requests ki list deta hai.

#### 7. `POST api/teacher/request/respond`
- **Purpose**: Recheck request ko Approve ya Reject karta hai. Agar Approve ho to Attendance record automatically `Present` ho jata hai.
- **Request Body (JSON)**:
  ```json
  {
    "RequestId": 12345,
    "AttId": 1055,
    "Status": "Approved"
  }
  ```

#### 8. `GET api/teacher/swap/eligible-teachers?secId={secId}&requesterId={requesterId}`
- **Purpose**: Class swap ke liye doosray faculty members ki list deta hai.

#### 9. `POST api/teacher/swap/request`
- **Purpose**: Kisi doosray teacher ko class swap request send karta hai.

#### 10. `GET api/teacher/{id}/swap-requests`
- **Purpose**: Teacher ko aane wali class swap requests list karta hai.

#### 11. `POST api/teacher/swap/respond`
- **Purpose**: Swap request ko Accept ya Reject karta hai. Agar Accept ho to enrolled students ko automated notice notification bhejta hai.

#### 12. `GET api/teacher/{id}/lock-warnings`
- **Purpose**: 7-Day Attendance Locking Rule ke tehat Pre-Lock Warnings deta hai.
- **Execution Flow**: Past 4 to 6 days mein jo classes schedule theen aur unki attendance mark nahi hui, unka automated alert banata hai:
  `"Urgent: Attendance for Software Engineering (BSSE-3A) on 08-Oct-2026 will be LOCKED in 3 day(s)!"`

---

### E. SessionController (`Controllers/SessionController.cs`)

Academic sessions ko manage karta hai.

#### 1. `GET api/sessions`
- **Purpose**: Tamam academic sessions (e.g. `Fall 2026`, `Spring 2026`) list karta hai.

#### 2. `POST api/sessions`
- **Purpose**: Naya session add karta hai ya existing ID return karta hai.
- **Request Body (JSON)**:
  ```json
  { "SessionName": "Fall 2026" }
  ```

---

### F. RequestController (`Controllers/RequestController.cs`)

Student ki recheck requests submit karne aur dekhne ke liye.

#### 1. `POST api/request/submit`
- **Purpose**: Student apni kisi absent class par recheck request submit karta hai.
- **Request Body (JSON)**:
  ```json
  {
    "AttId": 1056,
    "Sid": 202601
  }
  ```

#### 2. `GET api/request/student/{sid}`
- **Purpose**: Student ki submit shuda requests aur unka status (Pending, Approved, Rejected) return karta hai.

---

### G. AdminController (`Controllers/AdminController.cs`)

Admin panel ke CSV uploads aur system operations.

#### 1. `POST api/admin/import-docs`
- **Purpose**: `D:\Fyp_Project\Docs\` folder mein mojood template CSV files (`teachers_template.csv`, `timetable_dual_teacher_sample.csv`, `students_template.csv`) ko Entity Framework ke zariye database mein import karta hai aur students ko sections mein enroll karta hai.

#### 2. `POST api/admin/upload/teachers`
- **Purpose**: Teachers ki CSV file multipart upload kar ke database mein upsert karta hai.

#### 3. `POST api/admin/upload/students`
- **Purpose**: Students ki CSV file upload karta hai aur unhein sections mein enroll karta hai.

#### 4. `POST api/admin/upload/timetable`
- **Purpose**: Timetable CSV upload karta hai (Dual-Teacher `Dr. Asif & Mr. Ali` support ke sath).

#### 5. `POST api/admin/delete-data`
- **Purpose**: Admin credentials verify karne ke baad operational tables ka data clear karta hai jabkay database structure aur admin account ko mehfooz rakhta hai.
- **Request Body (JSON)**:
  ```json
  {
    "Username": "admin@biit.edu.pk",
    "Password": "123"
  }
  ```

#### 6. `GET api/admin/notifications`
- **Purpose**: Cancelled classes aur class swaps ki reports fetch karta hai.

#### 7. `POST api/admin/notifications/clear`
- **Purpose**: Admin notifications clear karta hai.

---

## 5. Frontend Integration Guide (React Native / Mobile App)

Aapka frontend project `D:\Fyp_Project\Smart_Attendance_App` mein mojood hai. Nayi API ke sath connect karne ke liye mandarja zail steps follow karein:

### Step 1: Base URL Configuration
Apni app ke config file ya API helper (e.g. `src/utils/api.js` ya `src/constants/config.js`) mein Base URL set karein:

```javascript
// Android Emulator ke liye host machine ki IP 10.0.2.2 hoti hai:
export const BASE_URL = "http://10.0.2.2:8080";

// Agar physical phone par run kar rahe hon to apna Wi-Fi IP address use karein:
// export const BASE_URL = "http://192.168.1.15:8080";

// Web browser par test karne ke liye:
// export const BASE_URL = "http://localhost:8080";
```

---

### Step 2: Login API Integration Example (`Login.js`)

```javascript
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BASE_URL } from '../utils/config';

export const loginUser = async (email, password, role) => {
  try {
    const response = await axios.post(`${BASE_URL}/api/auth/login`, {
      Email: email.trim(),
      Password: password.trim(),
      Role: role.toLowerCase()
    });

    if (response.data && response.data.message === "Login successful") {
      const user = response.data.user;
      // User data ko AsyncStorage mein save karein
      await AsyncStorage.setItem('user', JSON.stringify(user));
      return { success: true, user };
    } else {
      return { success: false, message: response.data.message || "Invalid credentials" };
    }
  } catch (error) {
    const errorMsg = error.response?.data?.message || error.message || "Server connection failed";
    return { success: false, message: errorMsg };
  }
};
```

---

### Step 3: Student Timetable Integration Example (`StudentScreen1.js`)

```javascript
import axios from 'axios';
import { BASE_URL } from '../utils/config';

export const fetchStudentTimetable = async (studentId, day = null) => {
  try {
    const url = day 
      ? `${BASE_URL}/api/student/${studentId}/timetable?day=${day}`
      : `${BASE_URL}/api/student/${studentId}/timetable`;
      
    const response = await axios.get(url);
    return response.data; // Array of timetable items
  } catch (error) {
    console.error("Error fetching timetable:", error);
    return [];
  }
};
```

---

### Step 4: Teacher Mark Attendance Integration (`TeacherScreen2.js`)

```javascript
import axios from 'axios';
import { BASE_URL } from '../utils/config';

export const submitAttendance = async (secId, date, studentsList) => {
  try {
    // studentsList format: [{ StudentId: 202601, Status: 'Present' }, ...]
    const response = await axios.post(`${BASE_URL}/api/attendance/mark`, {
      SecId: secId,
      Date: date, // "2026-10-12"
      Students: studentsList
    });

    return { success: true, message: response.data.message };
  } catch (error) {
    // 7-day lock warning message ko catch karein
    const errorMsg = error.response?.data?.Message || error.response?.data || error.message;
    return { success: false, message: errorMsg };
  }
};
```

---

### Step 5: Upload Photo Proof Integration (`CameraScreen.js`)

```javascript
import axios from 'axios';
import { BASE_URL } from '../utils/config';

export const uploadAttendanceProof = async (imageUri, secId, tid, date) => {
  try {
    const formData = new FormData();
    formData.append('secId', secId.toString());
    formData.append('tid', tid.toString());
    formData.append('date', date);
    formData.append('proof', {
      uri: imageUri,
      type: 'image/jpeg',
      name: `proof_${secId}_${Date.now()}.jpg`,
    });

    const response = await axios.post(`${BASE_URL}/api/attendance/proof`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    return { success: true, data: response.data };
  } catch (error) {
    console.error("Proof upload error:", error);
    return { success: false, message: error.message };
  }
};
```

---

### Step 6: Pre-Lock Warnings Integration (`TeacherDashboard.js`)

```javascript
import axios from 'axios';
import { BASE_URL } from '../utils/config';

export const checkLockWarnings = async (teacherId) => {
  try {
    const response = await axios.get(`${BASE_URL}/api/teacher/${teacherId}/lock-warnings`);
    // response.data mein wo classes hongi jinki deadline 1-3 din mein khatam hone wali hai
    return response.data;
  } catch (error) {
    return [];
  }
};
```

---

## 6. How to Run & Host this API

1. **Visual Studio se run karna**:
   - `D:\API's\SmartAttendance_API.sln` ko Visual Studio mein open karein.
   - `F5` ya `Ctrl + F5` press karein.
2. **IIS / IIS Express se run karna**:
   ```powershell
   & "C:\Program Files\IIS Express\iisexpress.exe" /path:"D:\API's" /port:8080
   ```
3. **MSBuild se Build verify karna**:
   ```powershell
   & "C:\Program Files\Microsoft Visual Studio\18\Community\MSBuild\Current\Bin\MSBuild.exe" "D:\API's\SmartAttendance_API.csproj" /t:Build /p:Configuration=Release
   ```

---
*Smart Attendance System API (Database-First Approach) — Built and verified with 0 errors.*
