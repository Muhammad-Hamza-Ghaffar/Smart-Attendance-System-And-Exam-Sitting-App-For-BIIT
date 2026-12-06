using Newtonsoft.Json.Linq;
using SmartAttendance_API.DAL;
using SmartAttendance_API.Models;
using System;
using System.Collections.Generic;
using System.Data.SqlClient;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Web.Http;
using System.Web.Http.Cors;

namespace SmartAttendance_API.Controllers
{
    [EnableCors(origins: "*", headers: "*", methods: "*")]
    public class AdminController : ApiController
    {
        private class TeacherCacheEntry
        {
            public int Tid { get; set; }
            public string Name { get; set; }
            public string Email { get; set; }
            public string Designation { get; set; }
        }

        // Known BIIT Timetable short-name -> canonical full name / email aliases
        private static readonly Dictionary<string, (string CanonicalName, string PreferredEmail)> KnownTeacherAliases =
            new Dictionary<string, (string, string)>(StringComparer.OrdinalIgnoreCase)
            {
                { "Noman", ("MUHAMMAD NOUMAN IQBAL", "nauman@biit.edu.pk") },
                { "Mr. Noman", ("MUHAMMAD NOUMAN IQBAL", "nauman@biit.edu.pk") },
                { "Nouman", ("MUHAMMAD NOUMAN IQBAL", "nauman@biit.edu.pk") },
                { "Mr. Nouman", ("MUHAMMAD NOUMAN IQBAL", "nauman@biit.edu.pk") },
                { "Shafiq", ("MUHAMMAD SHAFIQUE GONDAL", "shafiq@biit.edu.pk") },
                { "Mr. Shafiq", ("MUHAMMAD SHAFIQUE GONDAL", "shafiq@biit.edu.pk") },
                { "Shafique", ("MUHAMMAD SHAFIQUE GONDAL", "shafiq@biit.edu.pk") },
                { "Mr. Shafique", ("MUHAMMAD SHAFIQUE GONDAL", "shafiq@biit.edu.pk") },
                { "Umer", ("UMAR FAROOQ", "umar@biit.edu.pk") },
                { "Mr. Umer", ("UMAR FAROOQ", "umar@biit.edu.pk") },
                { "Umar", ("UMAR FAROOQ", "umar@biit.edu.pk") },
                { "Mr. Umar", ("UMAR FAROOQ", "umar@biit.edu.pk") },
                { "ZerAfshan", ("ZER AFSHAN GOHER", "zer@biit.edu.pk") },
                { "Amir", ("AMIR RASHID", "amir@biit.edu.pk") },
                { "Ali", ("ALI BIN TAHIR", "ali@biit.edu.pk") },
                { "Adeel", ("ADEEL SOHAIL", "adeel@biit.edu.pk") },
                { "Mr. Adeel", ("ADEEL SOHAIL", "adeel@biit.edu.pk") },
                { "Sohail", ("SOHAIL ADIL KHAN", "sohail@biit.edu.pk") },
                { "Summaya", ("SUMMAYA RASHID", "summaya@biit.edu.pk") },
                { "Ms. Summaya", ("SUMMAYA RASHID", "summaya@biit.edu.pk") },
                { "Summaya Rashid", ("SUMMAYA RASHID", "summaya@biit.edu.pk") },
                { "Ms. Summaya Rashid", ("SUMMAYA RASHID", "summaya@biit.edu.pk") },
                { "Dr. Munir", ("MUNIR AHMAD", "munir@biit.edu.pk") },
                { "Dr. Mohsin", ("DR. Mohsin RAZA", "mohsin@biit.edu.pk") },
                { "Dr. Zeeshan", ("MUHAMMAD ZEESHAN MUZAFFAR", "zeeshan@biit.edu.pk") },
                { "Dr. Saeed", ("SAEED IQBAL", "saeed@biit.edu.pk") },
                { "Dr. Naseer", ("DR. NASEER AHMAD SAJID", "naseer@biit.edu.pk") },
                { "Dr. Sadaf", ("Dr. SADAF GUL", "sadaf@biit.edu.pk") },
                { "Dr. Ayesha", ("DR. AYESHA MANZOOR", "ayesha@biit.edu.pk") },
                { "Dr. Iram", ("DR. IRAM ILYAS", "iram@biit.edu.pk") },
                { "Danial", ("MUHAMMAD DANIYAL", "danial@biit.edu.pk") },
                { "Ihtisham", ("IHTESHAM SALEEM", "ihtisham@biit.edu.pk") },
                { "Osama", ("MUHAMMAD OSSAMA ALI", "osama@biit.edu.pk") },
                { "Beenish", ("Mrs. Beenish", "beenish@biit.edu.pk") },
                { "Mrs. Beenish", ("Mrs. Beenish", "beenish@biit.edu.pk") },
                { "Ms. Beenish", ("Mrs. Beenish", "beenish@biit.edu.pk") },
                { "Sumaira", ("Mrs. Sumaira", "sumaira@biit.edu.pk") },
                { "Mrs. Sumaira", ("Mrs. Sumaira", "sumaira@biit.edu.pk") },
                { "Ms. Sumaira", ("Mrs. Sumaira", "sumaira@biit.edu.pk") },
                { "Javeria", ("JAWERIA", "jaweria@biit.edu.pk") },
                { "Ms. Javeria", ("JAWERIA", "jaweria@biit.edu.pk") },
                { "Jaweria", ("JAWERIA", "jaweria@biit.edu.pk") },
                { "Ms. Jaweria", ("JAWERIA", "jaweria@biit.edu.pk") },
                { "Nadia", ("Ms. Nadia", "nadia@biit.edu.pk") },
                { "Hina", ("Hina", "hina@biit.edu.pk") },
                { "Sabir", ("FARHAN SABIR", "farhan@biit.edu.pk") },
                { "Mr. Shahid Jamil", ("Mr. Shahid Jamil", "shahidjamil@biit.edu.pk") },
                { "Shahid Jamil", ("Mr. Shahid Jamil", "shahidjamil@biit.edu.pk") },
                { "Mr. Ahsan", ("Mr. Ahsan", "ahsan@biit.edu.pk") },
                { "Ahsan", ("Mr. Ahsan", "ahsan@biit.edu.pk") }
            };

        private void LogError(string msg)
        {
            try { File.AppendAllText("D:\\Fyp_Project\\AdminErrorLog.txt", DateTime.Now + ": " + msg + Environment.NewLine); } catch { }
        }

        public static void EnsureSchemaColumns(SqlConnection con = null)
        {
            // All columns exist in database schema
        }

        private static string[] SplitCsvLine(string line)
        {
            var values = new List<string>();
            if (line == null) return values.ToArray();

            bool inQuotes = false;
            var current = new System.Text.StringBuilder();
            for (int i = 0; i < line.Length; i++)
            {
                char c = line[i];
                if (c == '\"')
                {
                    if (inQuotes && i + 1 < line.Length && line[i + 1] == '\"')
                    {
                        current.Append('\"');
                        i++;
                    }
                    else
                    {
                        inQuotes = !inQuotes;
                    }
                }
                else if (c == ',' && !inQuotes)
                {
                    values.Add(current.ToString());
                    current.Clear();
                }
                else
                {
                    current.Append(c);
                }
            }
            values.Add(current.ToString());
            return values.ToArray();
        }

        public static int GetOrCreateSession(AppDbContext db, string sessionName)
        {
            if (string.IsNullOrWhiteSpace(sessionName)) sessionName = "Fall 2026";
            string sName = sessionName.Trim();
            var existing = db.Sessions.FirstOrDefault(s => s.session_name.ToLower() == sName.ToLower());
            if (existing != null) return existing.session_id;

            int newId = (db.Sessions.Select(s => (int?)s.session_id).Max() ?? 0) + 1;
            var newSession = new Session
            {
                session_id = newId,
                session_name = sName
            };
            db.Sessions.Add(newSession);
            db.SaveChanges();
            return newId;
        }

        public static int GetOrCreateCourse(AppDbContext db, string courseName)
        {
            if (string.IsNullOrWhiteSpace(courseName)) courseName = "General Course";
            string cName = courseName.Trim();
            var existing = db.Courses.FirstOrDefault(c => c.course_name.ToLower() == cName.ToLower());
            if (existing != null) return existing.course_id;

            int newId = (db.Courses.Select(c => (int?)c.course_id).Max() ?? 0) + 1;
            var newCourse = new Course
            {
                course_id = newId,
                course_name = cName
            };
            db.Courses.Add(newCourse);
            db.SaveChanges();
            return newId;
        }

        private static string StripHonorifics(string name)
        {
            if (string.IsNullOrWhiteSpace(name)) return "";
            string cleaned = Regex.Replace(name, @"^(?:dr\.?|mr\.?|mrs\.?|ms\.?|prof\.?)\s*", "", RegexOptions.IgnoreCase);
            return Regex.Replace(cleaned, @"\s+", " ").Trim();
        }

        private static List<TeacherCacheEntry> LoadTeacherCache(AppDbContext db)
        {
            return db.Teachers.Select(t => new TeacherCacheEntry
            {
                Tid = t.Tid,
                Name = t.Name ?? "",
                Email = t.Email ?? "",
                Designation = t.Designation
            }).ToList();
        }

        private static TeacherCacheEntry FindMatchingTeacherInCache(List<TeacherCacheEntry> cache, string rawName)
        {
            if (string.IsNullOrWhiteSpace(rawName)) return null;
            string trimmed = rawName.Trim();
            string strippedInput = StripHonorifics(trimmed);

            var orderedCache = cache.OrderBy(t => t.Tid >= 500 ? 1 : 0).ThenBy(t => t.Tid).ToList();

            // 1. Check known BIIT short-name alias
            if (KnownTeacherAliases.TryGetValue(trimmed, out var aliasInfo) ||
                KnownTeacherAliases.TryGetValue(strippedInput, out aliasInfo))
            {
                var byEmail = orderedCache.FirstOrDefault(t => t.Email.Equals(aliasInfo.PreferredEmail, StringComparison.OrdinalIgnoreCase));
                if (byEmail != null) return byEmail;

                var byCanonical = orderedCache.FirstOrDefault(t =>
                    StripHonorifics(t.Name).Equals(StripHonorifics(aliasInfo.CanonicalName), StringComparison.OrdinalIgnoreCase));
                if (byCanonical != null) return byCanonical;
            }

            // 2. Exact case-insensitive match on full Name
            var exact = orderedCache.FirstOrDefault(t => t.Name.Equals(trimmed, StringComparison.OrdinalIgnoreCase));
            if (exact != null) return exact;

            // 3. Exact match after stripping honorifics
            var exactStripped = orderedCache.FirstOrDefault(t =>
                StripHonorifics(t.Name).Equals(strippedInput, StringComparison.OrdinalIgnoreCase));
            if (exactStripped != null) return exactStripped;

            // 4. Multi-token / whole-word boundary matching
            var inputTokens = strippedInput
                .Split(new[] { ' ', '.', '-' }, StringSplitOptions.RemoveEmptyEntries)
                .Where(tok => tok.Length > 1)
                .ToList();

            if (inputTokens.Count > 0)
            {
                var candidates = orderedCache.Where(t =>
                {
                    var dbTokens = StripHonorifics(t.Name)
                        .Split(new[] { ' ', '.', '-' }, StringSplitOptions.RemoveEmptyEntries);
                    return inputTokens.All(it => dbTokens.Any(dt => dt.Equals(it, StringComparison.OrdinalIgnoreCase)));
                }).ToList();

                if (candidates.Count == 1)
                {
                    if (inputTokens.Count >= 2 ||
                        !KnownTeacherAliases.Values.Any(v =>
                            v.CanonicalName.Equals(candidates[0].Name, StringComparison.OrdinalIgnoreCase) &&
                            !KnownTeacherAliases.ContainsKey(trimmed)))
                    {
                        return candidates[0];
                    }
                }
            }

            return null;
        }

        private static int ResolveOrCreateTeacherSmart(
            AppDbContext db,
            List<TeacherCacheEntry> cache,
            string rawTeacherName,
            string roleDesignation)
        {
            if (string.IsNullOrWhiteSpace(rawTeacherName)) rawTeacherName = "Faculty Member";
            string trimmed = rawTeacherName.Trim();
            string strippedInput = StripHonorifics(trimmed);

            var matched = FindMatchingTeacherInCache(cache, trimmed);
            if (matched != null)
            {
                if (!string.IsNullOrWhiteSpace(roleDesignation) &&
                    !string.Equals(matched.Designation, roleDesignation, StringComparison.OrdinalIgnoreCase))
                {
                    bool keepSenior = string.Equals(matched.Designation, "Senior Teacher", StringComparison.OrdinalIgnoreCase) &&
                                      string.Equals(roleDesignation, "Junior Lecturer", StringComparison.OrdinalIgnoreCase);
                    if (!keepSenior)
                    {
                        var tEntity = db.Teachers.FirstOrDefault(t => t.Tid == matched.Tid);
                        if (tEntity != null)
                        {
                            tEntity.Designation = roleDesignation;
                            db.SaveChanges();
                        }
                        matched.Designation = roleDesignation;
                    }
                }
                return matched.Tid;
            }

            string displayName = (KnownTeacherAliases.TryGetValue(trimmed, out var alias) || KnownTeacherAliases.TryGetValue(strippedInput, out alias))
                ? alias.CanonicalName
                : trimmed;

            string baseEmailLocal = (KnownTeacherAliases.TryGetValue(trimmed, out var aliasEmail) || KnownTeacherAliases.TryGetValue(strippedInput, out aliasEmail))
                ? aliasEmail.PreferredEmail.Split('@')[0]
                : Regex.Replace(strippedInput.ToLowerInvariant(), @"[^a-z0-9]", "");

            if (string.IsNullOrEmpty(baseEmailLocal)) baseEmailLocal = "faculty";

            var usedEmails = new HashSet<string>(cache.Select(c => c.Email ?? ""), StringComparer.OrdinalIgnoreCase);
            string email = baseEmailLocal + "@biit.edu.pk";
            int suffix = 2;
            while (usedEmails.Contains(email))
            {
                email = $"{baseEmailLocal}{suffix}@biit.edu.pk";
                suffix++;
            }

            int nextTid = (cache.Count > 0 ? cache.Max(c => c.Tid) : 500) + 1;
            if (nextTid < 501) nextTid = 501;
            string finalDesig = string.IsNullOrWhiteSpace(roleDesignation) ? "Senior Teacher" : roleDesignation;

            var newTeacher = new Teacher
            {
                Tid = nextTid,
                Name = displayName,
                Email = email,
                password = "123",
                Designation = finalDesig
            };
            db.Teachers.Add(newTeacher);
            db.SaveChanges();

            cache.Add(new TeacherCacheEntry
            {
                Tid = nextTid,
                Name = displayName,
                Email = email,
                Designation = finalDesig
            });

            return nextTid;
        }

        public static int GetOrCreateSectionWithTeachers(AppDbContext db, string secName, int courseId, int tid, int? assistantTid, int sessionId)
        {
            string normalizedSec = ExcelTimetableParser.NormalizeSectionName(secName);
            string lowerSec = normalizedSec.ToLowerInvariant();

            var existingSec = db.Sections.FirstOrDefault(s => s.sec_name.ToLower() == lowerSec && s.course_id == courseId);
            if (existingSec != null)
            {
                existingSec.sec_name = normalizedSec;
                existingSec.Tid = tid;
                existingSec.Assistant_Tid = assistantTid;
                existingSec.session_id = sessionId;
                db.SaveChanges();
                return existingSec.sec_id;
            }
            else
            {
                int newSid = (db.Sections.Select(s => (int?)s.sec_id).Max() ?? 0) + 1;
                var newSec = new Section
                {
                    sec_id = newSid,
                    sec_name = normalizedSec,
                    course_id = courseId,
                    Tid = tid,
                    Assistant_Tid = assistantTid,
                    session_id = sessionId
                };
                db.Sections.Add(newSec);
                db.SaveChanges();
                return newSid;
            }
        }

        private static void SyncEnrollmentsForAllStudents(AppDbContext db)
        {
            var studentsWithSec = db.Students
                .Where(s => s.section_name != null && s.section_name != "")
                .Select(s => new { s.sid, s.section_name, s.session_id })
                .ToList();

            var sections = db.Sections.Select(s => new { s.sec_id, s.sec_name, s.session_id }).ToList();
            var existingEnrollments = db.Enrollments.Select(e => new { e.sid, e.sec_id }).ToList();
            var enrollmentSet = new HashSet<string>(existingEnrollments.Select(e => $"{e.sid?.ToLower()}|{e.sec_id}"));

            int baseEid = db.Enrollments.Select(e => (int?)e.Eid).Max() ?? 0;
            var toAdd = new List<Enrollment>();

            foreach (var st in studentsWithSec)
            {
                string normSec = st.section_name.Trim().ToLowerInvariant();
                var matchedSecs = sections.Where(s => (s.sec_name ?? "").Trim().ToLowerInvariant() == normSec).ToList();
                foreach (var sec in matchedSecs)
                {
                    string key = $"{st.sid.ToLower()}|{sec.sec_id}";
                    if (!enrollmentSet.Contains(key))
                    {
                        enrollmentSet.Add(key);
                        baseEid++;
                        toAdd.Add(new Enrollment
                        {
                            Eid = baseEid,
                            sid = st.sid,
                            sec_id = sec.sec_id,
                            session_id = sec.session_id ?? st.session_id
                        });
                    }
                }
            }

            if (toAdd.Count > 0)
            {
                db.Enrollments.AddRange(toAdd);
                db.SaveChanges();
            }
        }

        private static string FormatAridSid(string rawSid)
        {
            if (string.IsNullOrWhiteSpace(rawSid)) return "";
            return rawSid.Trim(' ', '\"');
        }

        private static int ImportTeachersBytes(AppDbContext db, byte[] fileData)
        {
            var rows = ExcelTimetableParser.ReadTabularRows(fileData, SplitCsvLine);
            var cache = LoadTeacherCache(db);
            int count = 0;

            foreach (var parts in rows.Skip(1))
            {
                if (parts == null || parts.Length < 4) continue;

                string rawTid = parts[0].Trim(' ', '\"');
                if (string.IsNullOrWhiteSpace(rawTid) && string.IsNullOrWhiteSpace(parts[1])) continue;

                string name = parts[1].Trim(' ', '\"');
                string email = parts[2].Trim(' ', '\"');
                string password = string.IsNullOrWhiteSpace(parts[3]) ? "123" : parts[3].Trim(' ', '\"');
                string phone = parts.Length > 4 ? parts[4].Trim(' ', '\"') : null;
                if (string.Equals(phone, "NULL", StringComparison.OrdinalIgnoreCase)) phone = null;
                string designation = parts.Length > 5 ? parts[5].Trim(' ', '\"') : "Senior Teacher";
                if (string.IsNullOrWhiteSpace(designation)) designation = "Senior Teacher";

                string tidDigits = Regex.Replace(rawTid, @"\D", "");
                int preferredTid = 0;
                if (!int.TryParse(tidDigits, out preferredTid) || preferredTid == 0)
                {
                    preferredTid = Math.Abs(rawTid.GetHashCode()) % 80000 + 10000;
                }

                var existing = cache.FirstOrDefault(t => !string.IsNullOrEmpty(email) && t.Email.Equals(email, StringComparison.OrdinalIgnoreCase))
                            ?? cache.FirstOrDefault(t => t.Tid == preferredTid)
                            ?? FindMatchingTeacherInCache(cache, name);

                if (existing != null)
                {
                    bool emailTakenByOther = !string.IsNullOrEmpty(email) &&
                                             cache.Any(t => t.Tid != existing.Tid && t.Email.Equals(email, StringComparison.OrdinalIgnoreCase));
                    string safeEmail = emailTakenByOther || string.IsNullOrEmpty(email) ? existing.Email : email;

                    var teacherEntity = db.Teachers.FirstOrDefault(t => t.Tid == existing.Tid);
                    if (teacherEntity != null)
                    {
                        teacherEntity.Name = name;
                        teacherEntity.Email = safeEmail;
                        teacherEntity.password = password;
                        if (!string.IsNullOrEmpty(phone)) teacherEntity.Phone = phone;
                        teacherEntity.Designation = designation;
                        db.SaveChanges();
                    }

                    existing.Name = name;
                    existing.Email = safeEmail;
                    existing.Designation = designation;
                }
                else
                {
                    int finalTid = preferredTid;
                    while (cache.Any(t => t.Tid == finalTid))
                    {
                        finalTid++;
                    }

                    string safeEmail = string.IsNullOrWhiteSpace(email)
                        ? Regex.Replace(StripHonorifics(name).ToLowerInvariant(), @"[^a-z0-9]", "") + "@biit.edu.pk"
                        : email;

                    int suffix = 2;
                    string baseLocal = safeEmail.Split('@')[0];
                    while (cache.Any(t => t.Email.Equals(safeEmail, StringComparison.OrdinalIgnoreCase)))
                    {
                        safeEmail = $"{baseLocal}{suffix}@biit.edu.pk";
                        suffix++;
                    }

                    var newT = new Teacher
                    {
                        Tid = finalTid,
                        Name = name,
                        Email = safeEmail,
                        password = password,
                        Phone = !string.IsNullOrEmpty(phone) ? phone : null,
                        Designation = designation
                    };
                    db.Teachers.Add(newT);
                    db.SaveChanges();

                    cache.Add(new TeacherCacheEntry
                    {
                        Tid = finalTid,
                        Name = name,
                        Email = safeEmail,
                        Designation = designation
                    });
                }

                count++;
            }

            return count;
        }

        private static (int IdIdx, int NameIdx, int EmailIdx, int PassIdx, int SecIdx, int SessIdx, int StartRow) DetectStudentColumns(List<string[]> rows)
        {
            int idIdx = 0, nameIdx = 1, emailIdx = 2, passIdx = 3, secIdx = 4, sessIdx = 5;
            if (rows == null || rows.Count == 0)
                return (idIdx, nameIdx, emailIdx, passIdx, secIdx, sessIdx, 1);

            string[] header = rows[0];
            int matchedHeaders = 0;
            int hId = -1, hName = -1, hEmail = -1, hPass = -1, hSec = -1, hSess = -1;

            for (int i = 0; i < header.Length; i++)
            {
                string h = Regex.Replace((header[i] ?? "").Trim(' ', '\"').ToLowerInvariant(), @"[\s_]+", "");
                if (h == "studentid" || h == "sid" || h == "regno" || h == "rollno" || h == "aridno" || h == "id")
                {
                    if (hId < 0) { hId = i; matchedHeaders++; }
                }
                else if (h == "name" || h == "studentname" || h == "fullname")
                {
                    if (hName < 0) { hName = i; matchedHeaders++; }
                }
                else if (h == "email" || h == "emailaddress" || h == "mail")
                {
                    if (hEmail < 0) { hEmail = i; matchedHeaders++; }
                }
                else if (h == "password" || h == "pass")
                {
                    if (hPass < 0) { hPass = i; matchedHeaders++; }
                }
                else if (h == "section" || h == "sectionname" || h == "sec")
                {
                    if (hSec < 0) { hSec = i; matchedHeaders++; }
                }
                else if (h == "session" || h == "sessionname" || h == "academicsession")
                {
                    if (hSess < 0) { hSess = i; matchedHeaders++; }
                }
            }

            if (matchedHeaders >= 2)
            {
                return (
                    hId >= 0 ? hId : 0,
                    hName >= 0 ? hName : 1,
                    hEmail >= 0 ? hEmail : 2,
                    hPass,
                    hSec,
                    hSess,
                    1
                );
            }

            bool firstRowIsData = header.Length >= 3 && (header[2] ?? "").Contains("@");
            return (idIdx, nameIdx, emailIdx, passIdx, secIdx, sessIdx, firstRowIsData ? 0 : 1);
        }

        private static string GetCell(string[] parts, int idx)
        {
            if (parts == null || idx < 0 || idx >= parts.Length || parts[idx] == null) return "";
            return parts[idx].Trim(' ', '\"');
        }

        private static int ImportStudentsBytes(AppDbContext db, byte[] fileData)
        {
            var rows = ExcelTimetableParser.ReadTabularRows(fileData, SplitCsvLine);
            var cols = DetectStudentColumns(rows);
            int count = 0;

            foreach (var parts in rows.Skip(cols.StartRow))
            {
                if (parts == null || parts.Length < 3) continue;

                string sid = FormatAridSid(GetCell(parts, cols.IdIdx));
                string name = GetCell(parts, cols.NameIdx);
                if (string.IsNullOrWhiteSpace(sid) || string.IsNullOrWhiteSpace(name)) continue;

                string email = GetCell(parts, cols.EmailIdx);
                if (string.IsNullOrWhiteSpace(email))
                {
                    email = $"{sid.ToLowerInvariant()}@biit.edu.pk";
                }

                string password = GetCell(parts, cols.PassIdx);
                if (string.IsNullOrWhiteSpace(password)) password = "123";

                string rawSec = GetCell(parts, cols.SecIdx);
                string sectionName = !string.IsNullOrEmpty(rawSec) ? ExcelTimetableParser.NormalizeSectionName(rawSec) : "";
                string sessionName = GetCell(parts, cols.SessIdx);
                int csvSessionId = !string.IsNullOrEmpty(sessionName) ? GetOrCreateSession(db, sessionName) : 0;

                string lowerSid = sid.ToLowerInvariant();
                string lowerEmail = email.ToLowerInvariant();

                var student = db.Students.FirstOrDefault(s => s.sid.ToLower() == lowerSid);
                if (student == null)
                {
                    // Check by email
                    student = db.Students.FirstOrDefault(s => s.Email.ToLower() == lowerEmail);
                }

                if (student != null)
                {
                    student.Name = name;
                    student.password = password;
                    if (!string.IsNullOrEmpty(sectionName)) student.section_name = sectionName;
                    if (csvSessionId > 0) student.session_id = csvSessionId;
                    db.SaveChanges();
                }
                else
                {
                    var newStudent = new Student
                    {
                        sid = sid,
                        Name = name,
                        Email = email,
                        password = password,
                        section_name = !string.IsNullOrEmpty(sectionName) ? sectionName : null,
                        session_id = csvSessionId > 0 ? (int?)csvSessionId : null
                    };
                    db.Students.Add(newStudent);
                    db.SaveChanges();
                }

                count++;
            }

            SyncEnrollmentsForAllStudents(db);
            return count;
        }

        private static (int SlotCount, int SectionCourseCount, string SessionName) ImportTimetableBytes(
            AppDbContext db,
            byte[] fileData,
            string uploadedFileName,
            DateTime? semesterStartDate)
        {
            var parsed = ExcelTimetableParser.ParseTimetable(fileData, uploadedFileName, SplitCsvLine);
            if (parsed.Slots.Count == 0)
            {
                throw new InvalidOperationException("No valid timetable slots found in the uploaded file.");
            }

            // Auto-resolve Semester Start Date from AcademicCalendar if not explicitly provided
            if (!semesterStartDate.HasValue)
            {
                CalendarHelper.EnsureTablesExist(db);
                string detSession = (parsed.DetectedSessionName ?? "").Trim().ToLowerInvariant();
                var semEntry = db.AcademicCalendars
                    .Where(c => c.event_type == "Semester" && c.session_name.ToLower() == detSession)
                    .OrderByDescending(c => c.calendar_id)
                    .FirstOrDefault()
                    ?? db.AcademicCalendars
                        .Where(c => c.event_type == "Semester")
                        .OrderByDescending(c => c.calendar_id)
                        .FirstOrDefault();

                if (semEntry != null)
                {
                    semesterStartDate = semEntry.start_date;
                }
            }

            var teacherCache = LoadTeacherCache(db);
            var affectedSessionIds = new HashSet<int>();
            var touchedSecIds = new HashSet<int>();
            var activeTimetableIds = new HashSet<int>();

            var sessionCache = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
            var courseCache = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
            var secIdCache = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);

            int ResolveSessionCached(string sName)
            {
                string key = string.IsNullOrWhiteSpace(sName) ? parsed.DetectedSessionName : sName.Trim();
                if (!sessionCache.TryGetValue(key, out int id))
                {
                    id = GetOrCreateSession(db, key);
                    sessionCache[key] = id;
                }
                affectedSessionIds.Add(id);
                return id;
            }

            int ResolveCourseCached(string cName)
            {
                string key = string.IsNullOrWhiteSpace(cName) ? "General Course" : cName.Trim();
                if (!courseCache.TryGetValue(key, out int id))
                {
                    id = GetOrCreateCourse(db, key);
                    courseCache[key] = id;
                }
                return id;
            }

            // Step 1: Resolve all Senior & Junior Teachers and Upsert Section rows per (SectionName + CourseName)
            foreach (var kvp in parsed.SectionCourseTeachers)
            {
                var sc = kvp.Value;
                int courseId = ResolveCourseCached(sc.CourseName);
                int sessId = ResolveSessionCached(parsed.DetectedSessionName);

                string seniorRole = parsed.JuniorTeacherNames.Contains(sc.SeniorTeacher) && !parsed.SeniorTeacherNames.Contains(sc.SeniorTeacher)
                    ? "Junior Lecturer"
                    : "Senior Teacher";

                int seniorTid = ResolveOrCreateTeacherSmart(db, teacherCache, sc.SeniorTeacher, seniorRole);
                int? juniorTid = null;
                if (!string.IsNullOrWhiteSpace(sc.JuniorTeacher))
                {
                    juniorTid = ResolveOrCreateTeacherSmart(db, teacherCache, sc.JuniorTeacher, "Junior Lecturer");
                }

                int secId = GetOrCreateSectionWithTeachers(db, sc.SectionName, courseId, seniorTid, juniorTid, sessId);
                secIdCache[kvp.Key] = secId;
                touchedSecIds.Add(secId);
            }

            // Step 2: Upsert each deduplicated slot in TimeTable
            int maxTtId = db.TimeTables.Select(t => (int?)t.timetable_id).Max() ?? 0;

            foreach (var slot in parsed.Slots)
            {
                int sessId = ResolveSessionCached(slot.SessionName);
                string scKey = $"{slot.SectionName}|{slot.CourseName}";
                if (!secIdCache.TryGetValue(scKey, out int secId))
                {
                    int cId = ResolveCourseCached(slot.CourseName);
                    int sTid = ResolveOrCreateTeacherSmart(db, teacherCache, slot.SlotMainTeacher, "Senior Teacher");
                    int? aTid = !string.IsNullOrWhiteSpace(slot.SlotAssistantTeacher)
                        ? (int?)ResolveOrCreateTeacherSmart(db, teacherCache, slot.SlotAssistantTeacher, "Junior Lecturer")
                        : null;
                    secId = GetOrCreateSectionWithTeachers(db, slot.SectionName, cId, sTid, aTid, sessId);
                    secIdCache[scKey] = secId;
                    touchedSecIds.Add(secId);
                }

                string mainSlotRole = parsed.JuniorTeacherNames.Contains(slot.SlotMainTeacher) && !parsed.SeniorTeacherNames.Contains(slot.SlotMainTeacher)
                    ? "Junior Lecturer"
                    : "Senior Teacher";
                int slotMainTid = ResolveOrCreateTeacherSmart(db, teacherCache, slot.SlotMainTeacher, mainSlotRole);
                int? slotAsstTid = !string.IsNullOrWhiteSpace(slot.SlotAssistantTeacher)
                    ? (int?)ResolveOrCreateTeacherSmart(db, teacherCache, slot.SlotAssistantTeacher, "Junior Lecturer")
                    : null;

                string slotDay = slot.Day.Trim().ToLowerInvariant();
                string slotTime = slot.Time.Trim().ToLowerInvariant();

                var existingSlot = db.TimeTables.FirstOrDefault(t => t.sec_id == secId
                    && t.Day.ToLower() == slotDay
                    && t.Time.ToLower() == slotTime);

                if (existingSlot == null)
                {
                    maxTtId++;
                    var newTt = new TimeTable
                    {
                        timetable_id = maxTtId,
                        sec_id = secId,
                        Time = slot.Time,
                        Day = slot.Day,
                        venue = slot.Venue,
                        Tid = slotMainTid,
                        Assistant_Tid = slotAsstTid,
                        semester_start_date = semesterStartDate
                    };
                    db.TimeTables.Add(newTt);
                    db.SaveChanges();
                    activeTimetableIds.Add(maxTtId);
                }
                else
                {
                    existingSlot.Time = slot.Time;
                    existingSlot.Day = slot.Day;
                    existingSlot.venue = slot.Venue;
                    existingSlot.Tid = slotMainTid;
                    existingSlot.Assistant_Tid = slotAsstTid;
                    if (semesterStartDate.HasValue) existingSlot.semester_start_date = semesterStartDate;
                    db.SaveChanges();
                    activeTimetableIds.Add(existingSlot.timetable_id);
                }
            }

            // Step 3: Clean stale slots from previous timetable versions
            if (touchedSecIds.Count > 0 && activeTimetableIds.Count > 0)
            {
                var obsolete = db.TimeTables
                                 .Where(t => t.sec_id.HasValue && touchedSecIds.Contains(t.sec_id.Value) && !activeTimetableIds.Contains(t.timetable_id))
                                 .ToList();
                if (obsolete.Count > 0)
                {
                    db.TimeTables.RemoveRange(obsolete);
                    db.SaveChanges();
                }
            }

            // Step 4: Save Semester Start Date on affected Session rows if provided
            if (semesterStartDate.HasValue)
            {
                var sessionsToUpdate = db.Sessions.Where(s => affectedSessionIds.Contains(s.session_id)).ToList();
                foreach (var s in sessionsToUpdate)
                {
                    s.start_date = semesterStartDate.Value;
                }
                db.SaveChanges();
            }

            // Step 5: Automatically sync Student Enrollments for all sections
            SyncEnrollmentsForAllStudents(db);

            return (parsed.Slots.Count, parsed.SectionCourseTeachers.Count, parsed.DetectedSessionName);
        }

        public static void ImportDocsFiles(AppDbContext db)
        {
            string teachersPath = @"D:\Fyp_Project\Docs\teachers_template.csv";
            if (File.Exists(teachersPath))
            {
                byte[] tBytes = File.ReadAllBytes(teachersPath);
                ImportTeachersBytes(db, tBytes);
            }

            string ttV7Xlsx = @"D:\Fyp_Project\Docs\Classes_-_Timetable_Fall_2026_v7.xlsx";
            string ttV7Csv = @"D:\Fyp_Project\Docs\timetable_section_blocks.csv";
            string ttPath = @"D:\Fyp_Project\Docs\timetable_dual_teacher_sample.csv";

            if (File.Exists(ttV7Xlsx))
            {
                byte[] ttBytes = File.ReadAllBytes(ttV7Xlsx);
                ImportTimetableBytes(db, ttBytes, "Classes_-_Timetable_Fall_2026_v7.xlsx", null);
            }
            else if (File.Exists(ttV7Csv))
            {
                byte[] ttBytes = File.ReadAllBytes(ttV7Csv);
                ImportTimetableBytes(db, ttBytes, "timetable_section_blocks.csv", null);
            }
            else if (File.Exists(ttPath))
            {
                byte[] ttBytes = File.ReadAllBytes(ttPath);
                ImportTimetableBytes(db, ttBytes, "timetable_dual_teacher_sample.csv", null);
            }

            string studentsPath = @"D:\Fyp_Project\Docs\students_template.csv";
            if (File.Exists(studentsPath))
            {
                byte[] sBytes = File.ReadAllBytes(studentsPath);
                ImportStudentsBytes(db, sBytes);
            }
        }

        [HttpPost]
        [Route("api/admin/import-docs")]
        public IHttpActionResult ImportDocs()
        {
            try
            {
                using (var db = new AppDbContext())
                {
                    ImportDocsFiles(db);
                }
                return Ok(new { message = "Data from D:\\Fyp_Project\\Docs files imported successfully into database." });
            }
            catch (Exception ex)
            {
                LogError("ImportDocs CRASH: " + ex.ToString());
                return InternalServerError(ex);
            }
        }

        [HttpPost]
        [Route("api/admin/upload/teachers")]
        public async Task<IHttpActionResult> UploadTeachers()
        {
            try
            {
                var provider = new MultipartMemoryStreamProvider();
                await Request.Content.ReadAsMultipartAsync(provider);
                var file = provider.Contents.FirstOrDefault(c => !string.IsNullOrEmpty(c.Headers.ContentDisposition?.FileName)) ?? provider.Contents.FirstOrDefault();
                if (file == null) return BadRequest("No file uploaded");

                byte[] fileData = await file.ReadAsByteArrayAsync();
                int count;
                using (var db = new AppDbContext())
                {
                    count = ImportTeachersBytes(db, fileData);
                }
                return Ok(new { message = $"Successfully imported/updated {count} teachers (no duplicates)." });
            }
            catch (Exception ex)
            {
                LogError("Teacher Upload CRASH: " + ex.ToString());
                return ResponseMessage(Request.CreateErrorResponse(HttpStatusCode.InternalServerError, ex.Message));
            }
        }

        [HttpPost]
        [Route("api/admin/upload/students")]
        public async Task<IHttpActionResult> UploadStudents()
        {
            try
            {
                var provider = new MultipartMemoryStreamProvider();
                await Request.Content.ReadAsMultipartAsync(provider);
                var file = provider.Contents.FirstOrDefault(c => !string.IsNullOrEmpty(c.Headers.ContentDisposition?.FileName)) ?? provider.Contents.FirstOrDefault();
                if (file == null) return BadRequest("No file uploaded");

                byte[] fileData = await file.ReadAsByteArrayAsync();
                int count;
                using (var db = new AppDbContext())
                {
                    count = ImportStudentsBytes(db, fileData);
                }
                return Ok(new { message = $"Successfully imported/updated {count} students and synced section enrollments." });
            }
            catch (Exception ex)
            {
                LogError("Student Upload CRASH: " + ex.ToString());
                return ResponseMessage(Request.CreateErrorResponse(HttpStatusCode.InternalServerError, ex.Message));
            }
        }

        [HttpPost]
        [Route("api/admin/upload/timetable")]
        public async Task<IHttpActionResult> UploadTimetable()
        {
            try
            {
                string startDateStr = null;
                var queryPairs = Request.GetQueryNameValuePairs();
                var startParam = queryPairs.FirstOrDefault(kvp =>
                    kvp.Key.Equals("startDate", StringComparison.OrdinalIgnoreCase) ||
                    kvp.Key.Equals("semesterStartDate", StringComparison.OrdinalIgnoreCase));
                if (!string.IsNullOrEmpty(startParam.Value))
                {
                    startDateStr = startParam.Value;
                }

                var provider = new MultipartMemoryStreamProvider();
                await Request.Content.ReadAsMultipartAsync(provider);

                foreach (var contentItem in provider.Contents)
                {
                    var disposition = contentItem.Headers.ContentDisposition;
                    if (disposition != null && string.IsNullOrEmpty(disposition.FileName))
                    {
                        string fieldName = disposition.Name?.Trim('\"');
                        if (fieldName != null && (fieldName.Equals("startDate", StringComparison.OrdinalIgnoreCase) ||
                                                  fieldName.Equals("semesterStartDate", StringComparison.OrdinalIgnoreCase)))
                        {
                            startDateStr = await contentItem.ReadAsStringAsync();
                        }
                    }
                }

                DateTime? semesterStartDate = null;
                if (!string.IsNullOrWhiteSpace(startDateStr) && DateTime.TryParse(startDateStr, out DateTime parsedDate))
                {
                    semesterStartDate = parsedDate.Date;
                }

                var file = provider.Contents.FirstOrDefault(c => !string.IsNullOrEmpty(c.Headers.ContentDisposition?.FileName)) ?? provider.Contents.FirstOrDefault();
                if (file == null) return BadRequest("No file uploaded");

                string uploadedFileName = file.Headers.ContentDisposition?.FileName?.Trim('\"') ?? "timetable.xlsx";
                byte[] fileData = await file.ReadAsByteArrayAsync();

                (int SlotCount, int SectionCourseCount, string SessionName) stats;
                using (var db = new AppDbContext())
                {
                    stats = ImportTimetableBytes(db, fileData, uploadedFileName, semesterStartDate);
                }

                string startInfo = semesterStartDate.HasValue ? $" | Start Date: {semesterStartDate.Value:yyyy-MM-dd}" : "";
                return Ok(new
                {
                    message = $"Successfully synced {stats.SlotCount} unique timetable classes across {stats.SectionCourseCount} section-courses ({stats.SessionName}){startInfo}."
                });
            }
            catch (Exception ex)
            {
                LogError("Timetable Upload CRASH: " + ex.ToString());
                return ResponseMessage(Request.CreateErrorResponse(HttpStatusCode.InternalServerError, ex.Message));
            }
        }

        [HttpPost]
        [Route("api/admin/upload/seatingplan")]
        public async Task<IHttpActionResult> UploadSeatingPlan()
        {
            try
            {
                var provider = new MultipartMemoryStreamProvider();
                await Request.Content.ReadAsMultipartAsync(provider);
                var file = provider.Contents.FirstOrDefault(c => !string.IsNullOrEmpty(c.Headers.ContentDisposition?.FileName)) ?? provider.Contents.FirstOrDefault();
                if (file == null) return BadRequest("No file uploaded");

                byte[] fileData = await file.ReadAsByteArrayAsync();
                var rows = ExcelTimetableParser.ReadTabularRows(fileData, SplitCsvLine);

                bool isUniversityGrid = rows.Any(r => r != null && r.Any(c =>
                    !string.IsNullOrWhiteSpace(c) &&
                    (c.IndexOf("ROW #", StringComparison.OrdinalIgnoreCase) >= 0 ||
                     c.Trim().Equals("Seat No", StringComparison.OrdinalIgnoreCase))));

                if (!isUniversityGrid)
                {
                    int count = 0;
                    using (var db = new AppDbContext())
                    {
                        foreach (var parts in rows.Skip(1))
                        {
                            if (parts == null || parts.Length < 4) continue;
                            string paperName = parts[0].Trim(' ', '\"');
                            string courseCode = parts[1].Trim(' ', '\"');
                            string dateStr = parts[2].Trim(' ', '\"');
                            string timing = parts[3].Trim(' ', '\"');
                            string shift = parts.Length > 4 ? parts[4].Trim(' ', '\"') : "Morning";
                            string venue = parts.Length > 5 ? parts[5].Trim(' ', '\"') : "LT-1";
                            string venueType = parts.Length > 6 ? parts[6].Trim(' ', '\"') : (venue.StartsWith("Lab", StringComparison.OrdinalIgnoreCase) ? "Lab" : "LT");
                            string block = parts.Length > 7 ? parts[7].Trim(' ', '\"') : "Block-A";
                            string invigilator = parts.Length > 8 ? parts[8].Trim(' ', '\"') : "Faculty Member";
                            string seatNo = parts.Length > 9 ? parts[9].Trim(' ', '\"') : "A-01";
                            if (!DateTime.TryParse(dateStr, out DateTime examDate)) examDate = DateTime.Today;

                            string lowerPaper = paperName.ToLowerInvariant();
                            var existing = db.DateSheets.FirstOrDefault(d => d.paper_name.ToLower() == lowerPaper && d.seat_no == seatNo && d.exam_date == examDate.Date);
                            if (existing != null)
                            {
                                existing.course_code = courseCode;
                                existing.timing = timing;
                                existing.shift = shift;
                                existing.venue = venue;
                                existing.venue_type = venueType;
                                existing.block = block;
                                existing.invigilator = invigilator;
                            }
                            else
                            {
                                db.DateSheets.Add(new DateSheet
                                {
                                    paper_name = paperName,
                                    course_code = courseCode,
                                    exam_date = examDate.Date,
                                    timing = timing,
                                    shift = shift,
                                    venue = venue,
                                    venue_type = venueType,
                                    block = block,
                                    invigilator = invigilator,
                                    seat_no = seatNo
                                });
                            }
                            count++;
                        }
                        db.SaveChanges();
                    }
                    return Ok(new { message = $"Successfully imported {count} sitting plan entries." });
                }

                // Parse University Grid Seating Plan (multi-room, multi-row)
                var parsedRooms = new List<(string Room, string Date, string Time, List<string> RowLabels, List<string> Sections, List<string> Codes, List<string> Courses, List<(string SeatNo, int ColIdx, string RawCell)> Seats)>();
                string curRoom = "Room";
                string curDate = "";
                string curTime = "";

                for (int i = 0; i < rows.Count; i++)
                {
                    var r = rows[i];
                    if (r == null || r.Length == 0) continue;
                    var nonEmptyCells = r.Where(c => !string.IsNullOrWhiteSpace(c)).Select(c => c.Trim()).ToList();
                    if (nonEmptyCells.Count == 0) continue;
                    string firstNonEmpty = nonEmptyCells[0];

                    foreach (var cell in nonEmptyCells)
                    {
                        if (cell.StartsWith("Date:", StringComparison.OrdinalIgnoreCase))
                            curDate = cell.Substring(5).Trim();
                        else if (cell.StartsWith("Time:", StringComparison.OrdinalIgnoreCase))
                            curTime = cell.Substring(5).Trim();
                    }

                    if (firstNonEmpty.StartsWith("Seating Plan", StringComparison.OrdinalIgnoreCase))
                    {
                        var extra = nonEmptyCells.Skip(1).FirstOrDefault(c =>
                            !c.StartsWith("Date:", StringComparison.OrdinalIgnoreCase) &&
                            !c.StartsWith("Time:", StringComparison.OrdinalIgnoreCase));
                        if (!string.IsNullOrEmpty(extra))
                        {
                            curRoom = extra;
                        }
                        else if (firstNonEmpty.IndexOf("-", StringComparison.Ordinal) > 0)
                        {
                            string afterDash = firstNonEmpty.Substring(firstNonEmpty.IndexOf("-") + 1).Trim();
                            if (!string.IsNullOrEmpty(afterDash)) curRoom = afterDash;
                        }
                        continue;
                    }

                    bool isRowHeader = r.Any(c => !string.IsNullOrWhiteSpace(c) && c.IndexOf("ROW #", StringComparison.OrdinalIgnoreCase) >= 0);
                    if (!isRowHeader)
                    {
                        string roomFromPrefix = null;
                        for (int ci = 0; ci < nonEmptyCells.Count; ci++)
                        {
                            var cell = nonEmptyCells[ci];
                            if (cell.StartsWith("Room:", StringComparison.OrdinalIgnoreCase) || cell.StartsWith("Venue:", StringComparison.OrdinalIgnoreCase))
                            {
                                string val = cell.Substring(cell.IndexOf(':') + 1).Trim();
                                if (!string.IsNullOrEmpty(val)) { roomFromPrefix = val; break; }
                                if (ci + 1 < nonEmptyCells.Count) { roomFromPrefix = nonEmptyCells[ci + 1]; break; }
                            }
                            else if ((cell.Equals("Room", StringComparison.OrdinalIgnoreCase) || cell.Equals("Venue", StringComparison.OrdinalIgnoreCase)) && ci + 1 < nonEmptyCells.Count)
                            {
                                roomFromPrefix = nonEmptyCells[ci + 1];
                                break;
                            }
                        }

                        if (!string.IsNullOrEmpty(roomFromPrefix))
                        {
                            curRoom = roomFromPrefix;
                        }
                        else
                        {
                            var roomCandidates = nonEmptyCells.Where(c =>
                                !c.StartsWith("Date:", StringComparison.OrdinalIgnoreCase) &&
                                !c.StartsWith("Time:", StringComparison.OrdinalIgnoreCase) &&
                                !c.StartsWith("Shift:", StringComparison.OrdinalIgnoreCase) &&
                                !Regex.IsMatch(c, @"\d{4}-[A-Za-z]+-\d+")).ToList();

                            if (roomCandidates.Count >= 1 &&
                                !firstNonEmpty.StartsWith("Date:", StringComparison.OrdinalIgnoreCase) &&
                                !firstNonEmpty.StartsWith("Time:", StringComparison.OrdinalIgnoreCase))
                            {
                                curRoom = roomCandidates[0];
                            }
                        }
                        continue;
                    }

                    // Found ROW # header
                    var rowLabels = new List<string>();
                    for (int c = 1; c < r.Length; c++) rowLabels.Add(r[c]?.Trim() ?? $"ROW #{c}");

                    var sections = new List<string>();
                    var codes = new List<string>();
                    var courses = new List<string>();

                    // Look ahead for Section, Code, Course, and Seat No header
                    int j = i + 1;
                    while (j < rows.Count)
                    {
                        var nr = rows[j];
                        string c0 = nr.Length > 0 ? (nr[0] ?? "").Trim() : "";
                        if (c0.Equals("Seat No", StringComparison.OrdinalIgnoreCase))
                        {
                            j++;
                            break;
                        }
                        if (sections.Count == 0)
                        {
                            for (int c = 1; c <= rowLabels.Count; c++) sections.Add(c < nr.Length ? (nr[c] ?? "").Trim() : "");
                        }
                        else if (codes.Count == 0)
                        {
                            for (int c = 1; c <= rowLabels.Count; c++) codes.Add(c < nr.Length ? (nr[c] ?? "").Trim() : "");
                        }
                        else if (courses.Count == 0)
                        {
                            for (int c = 1; c <= rowLabels.Count; c++) courses.Add(c < nr.Length ? (nr[c] ?? "").Trim() : "");
                        }
                        j++;
                    }

                    var seatEntries = new List<(string SeatNo, int ColIdx, string RawCell)>();
                    while (j < rows.Count)
                    {
                        var sr = rows[j];
                        if (sr == null || sr.Length == 0) { j++; continue; }
                        string sFirst = sr.FirstOrDefault(c => !string.IsNullOrWhiteSpace(c))?.Trim() ?? "";
                        if (sFirst.StartsWith("Seating Plan", StringComparison.OrdinalIgnoreCase) ||
                            sFirst.StartsWith("Date:", StringComparison.OrdinalIgnoreCase) ||
                            sFirst.StartsWith("Time:", StringComparison.OrdinalIgnoreCase) ||
                            sFirst.StartsWith("Room:", StringComparison.OrdinalIgnoreCase) ||
                            sFirst.StartsWith("Venue:", StringComparison.OrdinalIgnoreCase) ||
                            sr.Any(c => !string.IsNullOrWhiteSpace(c) && c.IndexOf("ROW #", StringComparison.OrdinalIgnoreCase) >= 0) ||
                            (sr.Count(c => !string.IsNullOrWhiteSpace(c)) == 1 && !Regex.IsMatch(sFirst, @"\d{4}-[A-Za-z]+-\d+") && !int.TryParse(sFirst, out _)))
                        {
                            break;
                        }

                        string seatNo = sr.Length > 0 ? (sr[0] ?? "").Trim() : "";
                        for (int c = 1; c <= rowLabels.Count; c++)
                        {
                            string cell = c < sr.Length ? (sr[c] ?? "").Trim() : "";
                            if (!string.IsNullOrEmpty(cell) && Regex.IsMatch(cell, @"\d{4}-[A-Za-z]+-\d+"))
                            {
                                seatEntries.Add((string.IsNullOrEmpty(seatNo) ? "-" : seatNo, c - 1, cell));
                            }
                        }
                        j++;
                    }

                    string finalRoomName = string.IsNullOrWhiteSpace(curRoom) || curRoom.Equals("Room", StringComparison.OrdinalIgnoreCase)
                        ? $"Room {parsedRooms.Count + 1}"
                        : curRoom;
                    parsedRooms.Add((finalRoomName, curDate, curTime, rowLabels, sections, codes, courses, seatEntries));
                    curRoom = "Room";
                    i = j - 1;
                }

                // Evaluate attendance for each student + course against DB
                using (var db = new AppDbContext())
                {
                    int minPct = EnsureAndGetMinAttendancePercent(db);

                    var attStats = (from a in db.Attendances
                                    join e in db.Enrollments on a.Eid equals e.Eid
                                    join s in db.Sections on e.sec_id equals s.sec_id
                                    join c in db.Courses on s.course_id equals c.course_id
                                    select new
                                    {
                                        sid = e.sid,
                                        course = c.course_name,
                                        status = a.status
                                    }).ToList();

                    string NormCourse(string name) => Regex.Replace((name ?? "").ToLowerInvariant(), @"[^a-z0-9]", "");

                    var statsLookup = attStats
                        .GroupBy(x => $"{(x.sid ?? "").Trim().ToUpperInvariant()}|{NormCourse(x.course)}")
                        .ToDictionary(
                            g => g.Key,
                            g =>
                            {
                                int tot = g.Count();
                                int att = g.Count(x => string.Equals(x.status, "Present", StringComparison.OrdinalIgnoreCase));
                                return (Attended: att, Total: tot);
                            }
                        );

                    // Also group by sid only in case course name differs slightly (partial match fallback)
                    var byStudent = attStats
                        .GroupBy(x => (x.sid ?? "").Trim().ToUpperInvariant())
                        .ToDictionary(
                            g => g.Key,
                            g => g.GroupBy(x => NormCourse(x.course))
                                  .ToDictionary(cg => cg.Key, cg => (Attended: cg.Count(x => string.Equals(x.status, "Present", StringComparison.OrdinalIgnoreCase)), Total: cg.Count()))
                        );

                    int totalSeats = 0;
                    int shortCount = 0;
                    var roomDtos = new List<object>();

                    foreach (var rm in parsedRooms)
                    {
                        var seatDtos = new List<object>();
                        foreach (var st in rm.Seats)
                        {
                            totalSeats++;
                            var mReg = Regex.Match(st.RawCell, @"(\d{4}-[A-Za-z]+-\d+)");
                            string regNo = mReg.Success ? mReg.Groups[1].Value.ToUpperInvariant() : st.RawCell;

                            var mSec = Regex.Match(st.RawCell, @"\(([^)]+)\)");
                            string sec = mSec.Success
                                ? mSec.Groups[1].Value.Trim()
                                : (st.ColIdx < rm.Sections.Count ? rm.Sections[st.ColIdx] : "");

                            string code = st.ColIdx < rm.Codes.Count ? rm.Codes[st.ColIdx] : "";
                            string course = st.ColIdx < rm.Courses.Count ? rm.Courses[st.ColIdx] : "";
                            string rowLabel = st.ColIdx < rm.RowLabels.Count ? rm.RowLabels[st.ColIdx] : "";

                            string normC = NormCourse(course);
                            int attended = 0, total = 0;
                            if (statsLookup.TryGetValue($"{regNo}|{normC}", out var exactStat))
                            {
                                attended = exactStat.Attended;
                                total = exactStat.Total;
                            }
                            else if (byStudent.TryGetValue(regNo, out var stuCourses) && !string.IsNullOrEmpty(normC))
                            {
                                var partial = stuCourses.FirstOrDefault(kv => kv.Key.Contains(normC) || normC.Contains(kv.Key));
                                if (!string.IsNullOrEmpty(partial.Key))
                                {
                                    attended = partial.Value.Attended;
                                    total = partial.Value.Total;
                                }
                            }

                            double? percent = total > 0 ? (double?)Math.Round((attended * 100.0) / total, 1) : null;
                            bool isShort = total > 0 && percent.Value < minPct;
                            if (isShort) shortCount++;

                            seatDtos.Add(new
                            {
                                seatNo = st.SeatNo,
                                rowLabel,
                                regNo,
                                rawCell = st.RawCell,
                                section = sec,
                                courseCode = code,
                                courseName = course,
                                attended,
                                total,
                                percent,
                                isShortAttendance = isShort
                            });
                        }

                        roomDtos.Add(new
                        {
                            room = rm.Room,
                            date = rm.Date,
                            time = rm.Time,
                            totalSeats = seatDtos.Count,
                            shortCount = seatDtos.Count(s => (bool)((dynamic)s).isShortAttendance),
                            seats = seatDtos
                        });
                    }

                    return Ok(new
                    {
                        message = $"Seating plan processed: {totalSeats} seats across {roomDtos.Count} rooms. {shortCount} student(s) marked with short attendance (< {minPct}%).",
                        minPercentage = minPct,
                        totalSeats,
                        shortCount,
                        rooms = roomDtos
                    });
                }
            }
            catch (Exception ex)
            {
                LogError("SittingPlan Upload CRASH: " + ex.ToString());
                return ResponseMessage(Request.CreateErrorResponse(HttpStatusCode.InternalServerError, ex.Message));
            }
        }

        [HttpPost]
        [Route("api/admin/delete-data")]
        public IHttpActionResult DeleteDatabaseData([FromBody] JObject data)
        {
            string username = data?["Username"]?.ToString()?.Trim() ?? "";
            string password = data?["Password"]?.ToString()?.Trim() ?? "";

            if (string.IsNullOrWhiteSpace(username) || string.IsNullOrWhiteSpace(password))
            {
                return BadRequest("Admin username and password are required.");
            }

            try
            {
                using (var db = new AppDbContext())
                {
                    string lowerUser = username.ToLowerInvariant();
                    var admin = db.Admins.FirstOrDefault(a => (a.Email.ToLower() == lowerUser || a.Name.ToLower() == lowerUser) && a.password == password);

                    bool isValid = admin != null;
                    if (!isValid && ((username.Equals("admin", StringComparison.OrdinalIgnoreCase) || username.Equals("admin@biit.edu.pk", StringComparison.OrdinalIgnoreCase)) && password == "123"))
                    {
                        isValid = true;
                    }

                    if (!isValid)
                    {
                        return BadRequest("Invalid admin username or password.");
                    }

                    db.AttendanceProofs.RemoveRange(db.AttendanceProofs);
                    db.RecheckRequests.RemoveRange(db.RecheckRequests);
                    db.Attendances.RemoveRange(db.Attendances);
                    db.Attendance_Blocks.RemoveRange(db.Attendance_Blocks);
                    db.SwapRequests.RemoveRange(db.SwapRequests);
                    db.CancelledClasses.RemoveRange(db.CancelledClasses);
                    db.Notifications.RemoveRange(db.Notifications);
                    db.GraderAllocators.RemoveRange(db.GraderAllocators);
                    db.Enrollments.RemoveRange(db.Enrollments);
                    db.DateSheets.RemoveRange(db.DateSheets);
                    db.TimeTables.RemoveRange(db.TimeTables);
                    db.Sections.RemoveRange(db.Sections);
                    db.Courses.RemoveRange(db.Courses);
                    db.Students.RemoveRange(db.Students);
                    db.Teachers.RemoveRange(db.Teachers);
                    db.RescheduleRequests.RemoveRange(db.RescheduleRequests);
                    db.DismissedAlerts.RemoveRange(db.DismissedAlerts);
                    db.SaveChanges();

                    if (!db.Admins.Any(a => a.Email.ToLower() == "admin@biit.edu.pk"))
                    {
                        db.Admins.Add(new Admin
                        {
                            admin_id = 1,
                            Name = "System Admin",
                            Email = "admin@biit.edu.pk",
                            password = "123"
                        });
                        db.SaveChanges();
                    }
                }

                return Ok(new { message = "All database data cleared successfully. Database structure preserved." });
            }
            catch (Exception ex)
            {
                LogError("DeleteData CRASH: " + ex.ToString());
                return InternalServerError(ex);
            }
        }

        [HttpGet]
        [Route("api/admin/notifications")]
        public IHttpActionResult GetAdminNotifications()
        {
            try
            {
                var list = new List<object>();
                using (var db = new AppDbContext())
                {
                    var dismissedKeys = new HashSet<string>(
                        db.DismissedAlerts
                          .Where(d => d.tid == 0)
                          .Select(d => d.alert_key)
                          .ToList(),
                        StringComparer.OrdinalIgnoreCase
                    );

                    // 1. Reschedule Requests
                    var reschedules = (from rr in db.RescheduleRequests
                                       join tr in db.Teachers on rr.tid equals tr.Tid into gTr
                                       from tr in gTr.DefaultIfEmpty()
                                       join s in db.Sections on rr.sec_id equals s.sec_id into gS
                                       from s in gS.DefaultIfEmpty()
                                       orderby rr.created_at descending
                                       select new
                                       {
                                           rr.reschedule_id,
                                           rr.status,
                                           TeacherName = tr != null ? tr.Name : "Teacher",
                                           Subject = rr.subject,
                                           Section = s != null ? s.sec_name : "N/A",
                                           rr.original_date,
                                           SlotType = rr.slot_type ?? (rr.subject.Contains("Lab") ? "Lab" : "LT"),
                                           Reason = rr.reason ?? "Class Cancelled",
                                           rr.rescheduled_date,
                                           rr.time_slot,
                                           rr.venue,
                                           rr.admin_note,
                                           Date = rr.created_at ?? DateTime.Now
                                       }).ToList();

                    foreach (var r in reschedules)
                    {
                        string status = r.status ?? "Pending Admin";
                        string teacherName = r.TeacherName;
                        string subject = r.Subject;
                        string section = r.Section;
                        string slotType = r.SlotType;
                        string reason = r.Reason;
                        string reschedDateStr = r.rescheduled_date.HasValue ? r.rescheduled_date.Value.ToString("yyyy-MM-dd") : null;
                        string reschedTime = r.time_slot;
                        string reschedVenue = r.venue;
                        string adminNote = r.admin_note;

                        string detail;
                        if (status == "Pending Admin" || status == "Pending")
                        {
                            detail = $"Teacher {teacherName} cancelled {subject} ({section}). Slot: {slotType}. Reason: {reason}. Awaiting makeup slot.";
                        }
                        else if (status == "Proposed")
                        {
                            detail = $"Proposed: {reschedDateStr} at {reschedTime} in {reschedVenue}. Awaiting teacher approval.";
                        }
                        else if (status == "Confirmed")
                        {
                            detail = $"Confirmed: Rescheduled on {reschedDateStr} at {reschedTime} in {reschedVenue}.";
                        }
                        else
                        {
                            detail = $"Reschedule {status} for {subject} ({section}).";
                        }

                        string key = $"Admin_Reschedule_{r.reschedule_id}";
                        if (dismissedKeys.Contains(key)) continue;

                        list.Add(new
                        {
                            Id = r.reschedule_id,
                            AlertKey = key,
                            RescheduleId = r.reschedule_id,
                            Type = "Reschedule",
                            Title = $"Class Reschedule ({status})",
                            Detail = detail,
                            TeacherName = teacherName,
                            Subject = subject,
                            Section = section,
                            SlotType = slotType,
                            Reason = reason,
                            Status = status,
                            RescheduledDate = reschedDateStr,
                            RescheduledTime = reschedTime,
                            RescheduledVenue = reschedVenue,
                            AdminNote = adminNote,
                            Date = r.Date
                        });
                    }

                    // 2. Any CancelledClass without a RescheduleRequest
                    var reschedSecTidDates = db.RescheduleRequests
                        .Where(rr => rr.sec_id.HasValue && rr.tid.HasValue && rr.original_date.HasValue)
                        .Select(rr => new { sec_id = rr.sec_id.Value, tid = rr.tid.Value, date = rr.original_date.Value })
                        .ToList();

                    var cancels = (from cc in db.CancelledClasses
                                   join s in db.Sections on cc.sec_id equals s.sec_id into gS
                                   from s in gS.DefaultIfEmpty()
                                   join c in db.Courses on s.course_id equals c.course_id into gC
                                   from c in gC.DefaultIfEmpty()
                                   join tr in db.Teachers on cc.Tid equals tr.Tid into gTr
                                   from tr in gTr.DefaultIfEmpty()
                                   orderby cc.cancel_date descending
                                   select new
                                   {
                                       cc.id,
                                       cc.sec_id,
                                       cc.Tid,
                                       cc.cancel_date,
                                       Subject = c != null ? c.course_name : cc.subject,
                                       Section = s != null ? s.sec_name : "N/A",
                                       TeacherName = tr != null ? tr.Name : "Teacher",
                                       Reason = cc.reason ?? "Class Cancelled"
                                   }).ToList();

                    foreach (var cc in cancels)
                    {
                        bool hasRr = cc.sec_id.HasValue && cc.Tid.HasValue && reschedSecTidDates.Any(x => x.sec_id == cc.sec_id.Value && x.tid == cc.Tid.Value && x.date.Date == cc.cancel_date.Date);
                        if (!hasRr)
                        {
                            string key = $"Admin_Cancelled_{cc.id}";
                            if (dismissedKeys.Contains(key)) continue;

                            list.Add(new
                            {
                                Id = cc.id,
                                AlertKey = key,
                                Type = "Cancelled",
                                Title = "Class Cancelled",
                                Detail = $"Teacher {cc.TeacherName} cancelled {cc.Subject} ({cc.Section}). Reason: {cc.Reason}",
                                Date = cc.cancel_date
                            });
                        }
                    }

                    // 3. Swap Requests
                    var swaps = (from sr in db.SwapRequests
                                 join tr1 in db.Teachers on sr.requester_tid equals tr1.Tid
                                 join tr2 in db.Teachers on sr.target_tid equals tr2.Tid
                                 join s in db.Sections on sr.sec_id equals s.sec_id
                                 join c in db.Courses on s.course_id equals c.course_id
                                 orderby sr.swap_date descending
                                 select new
                                 {
                                     Id = sr.swap_id,
                                     sr.status,
                                     RequesterName = tr1.Name,
                                     TargetName = tr2.Name,
                                     Subject = c.course_name,
                                     Section = s.sec_name,
                                     Date = sr.swap_date
                                 }).ToList();

                    foreach (var sw in swaps)
                    {
                        string key = $"Admin_Swap_{sw.Id}";
                        if (dismissedKeys.Contains(key)) continue;

                        list.Add(new
                        {
                            Id = sw.Id,
                            AlertKey = key,
                            Type = "Swap",
                            Title = $"Class Swap ({sw.status})",
                            Detail = $"Teachers {sw.RequesterName} and {sw.TargetName} swapped {sw.Subject} ({sw.Section})",
                            Date = sw.Date
                        });
                    }
                }

                return Ok(list);
            }
            catch (Exception ex)
            {
                LogError("GetAdminNotifications ERROR: " + ex.Message);
                return InternalServerError(ex);
            }
        }

        [HttpPost]
        [Route("api/admin/reschedule/propose")]
        public IHttpActionResult ProposeRescheduleSlot([FromBody] JObject data)
        {
            if (data == null) return BadRequest("Invalid request");
            int reschedId = data["RescheduleId"] != null ? Convert.ToInt32(data["RescheduleId"]) : 0;
            DateTime? reschedDate = data["RescheduledDate"] != null ? (DateTime?)Convert.ToDateTime(data["RescheduledDate"]) : null;
            string timeSlot = data["TimeSlot"]?.ToString() ?? "";
            string venue = data["Venue"]?.ToString() ?? "";
            string adminNote = data["AdminNote"]?.ToString() ?? "";

            if (reschedId <= 0 || !reschedDate.HasValue || string.IsNullOrWhiteSpace(timeSlot))
            {
                return BadRequest("RescheduleId, RescheduledDate, and TimeSlot are required.");
            }

            try
            {
                using (var db = new AppDbContext())
                {
                    var rr = db.RescheduleRequests.FirstOrDefault(r => r.reschedule_id == reschedId);
                    if (rr == null) return NotFound();

                    rr.rescheduled_date = reschedDate.Value.Date;
                    rr.time_slot = timeSlot;
                    rr.venue = venue;
                    rr.admin_note = adminNote;
                    rr.status = "Proposed";

                    int tid = rr.tid ?? 0;
                    string subject = rr.subject ?? "";
                    string section = db.Sections.Where(s => s.sec_id == rr.sec_id).Select(s => s.sec_name).FirstOrDefault() ?? "N/A";

                    if (tid > 0)
                    {
                        Random rnd = new Random();
                        int notId;
                        do
                        {
                            notId = rnd.Next(100000, 9999999);
                        } while (db.Notifications.Any(n => n.NotId == notId));

                        string notifMsg = $"Admin proposed a makeup slot for {subject} ({section}) on {reschedDate.Value:yyyy-MM-dd (dddd)} at {timeSlot} in venue {venue}. Please accept to confirm.";

                        db.Notifications.Add(new Notification
                        {
                            NotId = notId,
                            tid = tid,
                            Title = "Reschedule Slot Proposed",
                            Message = notifMsg,
                            Date = DateTime.Now,
                            IsRead = false
                        });
                    }

                    db.SaveChanges();
                }

                return Ok(new { message = "Slot proposed successfully and teacher notified." });
            }
            catch (Exception ex)
            {
                LogError("ProposeRescheduleSlot ERROR: " + ex.Message);
                return InternalServerError(ex);
            }
        }

        [HttpPost]
        [Route("api/admin/notifications/delete")]
        public IHttpActionResult DeleteAdminNotifications([FromBody] JObject body)
        {
            try
            {
                if (body == null) return BadRequest("Request body is required.");
                var keysToken = body["keys"] as JArray;
                if (keysToken == null || keysToken.Count == 0)
                    return BadRequest("At least one notification key is required.");

                var keys = keysToken.Select(k => k?.ToString()?.Trim()).Where(k => !string.IsNullOrEmpty(k)).Distinct().ToList();
                using (var db = new AppDbContext())
                {
                    var existing = new HashSet<string>(
                        db.DismissedAlerts.Where(d => d.tid == 0).Select(d => d.alert_key).ToList(),
                        StringComparer.OrdinalIgnoreCase
                    );

                    foreach (var key in keys)
                    {
                        if (!existing.Contains(key))
                        {
                            db.DismissedAlerts.Add(new DismissedAlert
                            {
                                tid = 0,
                                alert_key = key,
                                created_at = DateTime.Now
                            });
                            existing.Add(key);
                        }
                    }

                    db.SaveChanges();
                }

                return Ok(new { message = $"{keys.Count} notification(s) deleted." });
            }
            catch (Exception ex)
            {
                LogError("DeleteAdminNotifications ERROR: " + ex.Message);
                return InternalServerError(ex);
            }
        }

        [HttpPost]
        [Route("api/admin/notifications/clear")]
        public IHttpActionResult ClearAdminNotifications([FromBody] JObject body = null)
        {
            try
            {
                var keysToken = body?["keys"] as JArray;
                using (var db = new AppDbContext())
                {
                    var existing = new HashSet<string>(
                        db.DismissedAlerts.Where(d => d.tid == 0).Select(d => d.alert_key).ToList(),
                        StringComparer.OrdinalIgnoreCase
                    );

                    var toDismiss = new List<string>();
                    if (keysToken != null && keysToken.Count > 0)
                    {
                        toDismiss.AddRange(keysToken.Select(k => k?.ToString()?.Trim()).Where(k => !string.IsNullOrEmpty(k)));
                    }
                    else
                    {
                        toDismiss.AddRange(db.RescheduleRequests.Select(r => "Admin_Reschedule_" + r.reschedule_id).ToList());
                        toDismiss.AddRange(db.CancelledClasses.Select(c => "Admin_Cancelled_" + c.id).ToList());
                        toDismiss.AddRange(db.SwapRequests.Select(s => "Admin_Swap_" + s.swap_id).ToList());
                    }

                    foreach (var key in toDismiss.Distinct())
                    {
                        if (!existing.Contains(key))
                        {
                            db.DismissedAlerts.Add(new DismissedAlert
                            {
                                tid = 0,
                                alert_key = key,
                                created_at = DateTime.Now
                            });
                            existing.Add(key);
                        }
                    }

                    db.SaveChanges();
                }

                return Ok(new { message = "Admin notifications cleared." });
            }
            catch (Exception ex)
            {
                LogError("ClearAdminNotifications ERROR: " + ex.Message);
                return InternalServerError(ex);
            }
        }

        // ──────────────────────────────────────────────────────────────────
        // ACADEMIC CALENDAR & DAY SCHEDULE OVERRIDE
        // ──────────────────────────────────────────────────────────────────

        [HttpPost]
        [Route("api/admin/upload/academic-calendar")]
        public async Task<IHttpActionResult> UploadAcademicCalendar()
        {
            try
            {
                var provider = new MultipartMemoryStreamProvider();
                await Request.Content.ReadAsMultipartAsync(provider);
                var file = provider.Contents.FirstOrDefault(c => !string.IsNullOrEmpty(c.Headers.ContentDisposition?.FileName))
                           ?? provider.Contents.FirstOrDefault();
                if (file == null) return BadRequest("No file uploaded");

                byte[] fileData = await file.ReadAsByteArrayAsync();
                var parsed = CalendarHelper.ParseCalendarExcel(fileData, SplitCsvLine);

                using (var db = new AppDbContext())
                {
                    CalendarHelper.EnsureTablesExist(db);

                    // Replace existing entries for the same session_name so re-upload is clean
                    var existing = db.AcademicCalendars
                        .Where(c => c.session_name.ToLower() == parsed.SessionName.ToLower())
                        .ToList();
                    if (existing.Count > 0)
                    {
                        db.AcademicCalendars.RemoveRange(existing);
                    }

                    db.AcademicCalendars.AddRange(parsed.Entries);

                    // Sync Semester Start Date into Session & TimeTable from the "Semester Duration" row
                    var semEntry = parsed.Entries.FirstOrDefault(e => e.event_type == "Semester");
                    if (semEntry != null)
                    {
                        string sessLower = parsed.SessionName.Trim().ToLowerInvariant();
                        var matchingSessions = db.Sessions
                            .Where(s => s.session_name.ToLower() == sessLower)
                            .ToList();
                        foreach (var sess in matchingSessions)
                        {
                            sess.start_date = semEntry.start_date;
                        }

                        var matchingSessIds = matchingSessions.Select(s => s.session_id).ToList();
                        if (matchingSessIds.Count > 0)
                        {
                            var secIds = db.Sections
                                .Where(sec => sec.session_id.HasValue && matchingSessIds.Contains(sec.session_id.Value))
                                .Select(sec => sec.sec_id)
                                .ToList();
                            if (secIds.Count > 0)
                            {
                                var ttRows = db.TimeTables
                                    .Where(t => t.sec_id.HasValue && secIds.Contains(t.sec_id.Value))
                                    .ToList();
                                foreach (var tt in ttRows)
                                {
                                    tt.semester_start_date = semEntry.start_date;
                                }
                            }
                        }
                    }

                    db.SaveChanges();
                }

                return Ok(new
                {
                    message = $"Successfully imported {parsed.Entries.Count} academic calendar events for {parsed.SessionName}.",
                    sessionName = parsed.SessionName,
                    count = parsed.Entries.Count
                });
            }
            catch (Exception ex)
            {
                LogError("Academic Calendar Upload ERROR: " + ex.ToString());
                return ResponseMessage(Request.CreateErrorResponse(HttpStatusCode.InternalServerError, ex.Message));
            }
        }

        [HttpGet]
        [Route("api/admin/calendar/overview")]
        public IHttpActionResult GetCalendarOverview()
        {
            try
            {
                using (var db = new AppDbContext())
                {
                    CalendarHelper.EnsureTablesExist(db);

                    var events = db.AcademicCalendars
                        .OrderBy(c => c.start_date)
                        .ToList()
                        .Select(c => new
                        {
                            CalendarId = c.calendar_id,
                            SessionName = c.session_name,
                            Title = c.title,
                            EventType = c.event_type,
                            StartDate = c.start_date.ToString("yyyy-MM-dd"),
                            EndDate = c.end_date.ToString("yyyy-MM-dd"),
                            IsHoliday = c.is_holiday
                        })
                        .ToList();

                    var overrides = db.DayScheduleOverrides
                        .OrderByDescending(o => o.target_date)
                        .ToList()
                        .Select(o => new
                        {
                            OverrideId = o.override_id,
                            TargetDate = o.target_date.ToString("yyyy-MM-dd"),
                            ActionType = o.action_type,
                            FollowDay = o.follow_day,
                            Reason = o.reason
                        })
                        .ToList();

                    var todayStatus = CalendarHelper.GetDayStatus(db, DateTime.Today);

                    return Ok(new
                    {
                        Events = events,
                        Overrides = overrides,
                        TodayStatus = todayStatus
                    });
                }
            }
            catch (Exception ex)
            {
                LogError("GetCalendarOverview ERROR: " + ex.Message);
                return InternalServerError(ex);
            }
        }

        [HttpPost]
        [Route("api/admin/calendar/override")]
        public IHttpActionResult SaveScheduleOverride([FromBody] JObject data)
        {
            if (data == null) return BadRequest("Invalid request body.");

            string dateStr = data["TargetDate"]?.ToString();
            string actionType = data["ActionType"]?.ToString()?.Trim();
            string followDay = data["FollowDay"]?.ToString()?.Trim();
            string reason = data["Reason"]?.ToString()?.Trim();

            if (!DateTime.TryParse(dateStr, out DateTime targetDate))
                return BadRequest("Valid TargetDate (YYYY-MM-DD) is required.");

            if (!string.Equals(actionType, "Holiday", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(actionType, "DayOverride", StringComparison.OrdinalIgnoreCase))
            {
                return BadRequest("ActionType must be 'Holiday' or 'DayOverride'.");
            }

            if (string.Equals(actionType, "DayOverride", StringComparison.OrdinalIgnoreCase) &&
                string.IsNullOrWhiteSpace(followDay))
            {
                return BadRequest("FollowDay (e.g. Monday) is required for DayOverride.");
            }

            try
            {
                using (var db = new AppDbContext())
                {
                    CalendarHelper.EnsureTablesExist(db);
                    DateTime target = targetDate.Date;

                    var existing = db.DayScheduleOverrides.FirstOrDefault(o => o.target_date == target);
                    if (existing != null)
                    {
                        existing.action_type = string.Equals(actionType, "Holiday", StringComparison.OrdinalIgnoreCase) ? "Holiday" : "DayOverride";
                        existing.follow_day = existing.action_type == "DayOverride" ? followDay : null;
                        existing.reason = reason;
                        existing.created_at = DateTime.Now;
                    }
                    else
                    {
                        db.DayScheduleOverrides.Add(new DayScheduleOverride
                        {
                            target_date = target,
                            action_type = string.Equals(actionType, "Holiday", StringComparison.OrdinalIgnoreCase) ? "Holiday" : "DayOverride",
                            follow_day = string.Equals(actionType, "DayOverride", StringComparison.OrdinalIgnoreCase) ? followDay : null,
                            reason = reason,
                            created_at = DateTime.Now
                        });
                    }

                    // Notify Teachers and Students of the schedule update
                    string notifTitle = string.Equals(actionType, "Holiday", StringComparison.OrdinalIgnoreCase)
                        ? "Holiday Notice"
                        : "Timetable Day Override";

                    string notifMsg = string.Equals(actionType, "Holiday", StringComparison.OrdinalIgnoreCase)
                        ? $"Notice: {target:yyyy-MM-dd (dddd)} has been marked as a Holiday. {(string.IsNullOrWhiteSpace(reason) ? "" : "Reason: " + reason)}"
                        : $"Schedule Update: On {target:yyyy-MM-dd (dddd)}, {followDay}'s timetable will be followed. {(string.IsNullOrWhiteSpace(reason) ? "" : "Note: " + reason)}";

                    Random rnd = new Random();
                    var teacherIds = db.Teachers.Select(t => t.Tid).ToList();
                    foreach (var tid in teacherIds)
                    {
                        int notId = rnd.Next(100000, 9999999);
                        db.Notifications.Add(new Notification
                        {
                            NotId = notId,
                            tid = tid,
                            Title = notifTitle,
                            Message = notifMsg.Trim(),
                            Date = DateTime.Now,
                            IsRead = false
                        });
                    }

                    var studentIds = db.Students.Select(s => s.sid).ToList();
                    foreach (var sid in studentIds)
                    {
                        int notId = rnd.Next(100000, 9999999);
                        db.Notifications.Add(new Notification
                        {
                            NotId = notId,
                            sid = sid,
                            Title = notifTitle,
                            Message = notifMsg.Trim(),
                            Date = DateTime.Now,
                            IsRead = false
                        });
                    }

                    db.SaveChanges();
                }

                return Ok(new { message = "Schedule override saved and teachers/students notified." });
            }
            catch (Exception ex)
            {
                LogError("SaveScheduleOverride ERROR: " + ex.Message);
                return InternalServerError(ex);
            }
        }

        [HttpDelete]
        [Route("api/admin/calendar/override/{id}")]
        public IHttpActionResult DeleteScheduleOverride(int id)
        {
            try
            {
                using (var db = new AppDbContext())
                {
                    CalendarHelper.EnsureTablesExist(db);
                    var ov = db.DayScheduleOverrides.FirstOrDefault(o => o.override_id == id);
                    if (ov == null) return NotFound();

                    db.DayScheduleOverrides.Remove(ov);
                    db.SaveChanges();
                    return Ok(new { message = "Schedule override removed." });
                }
            }
            catch (Exception ex)
            {
                LogError("DeleteScheduleOverride ERROR: " + ex.Message);
                return InternalServerError(ex);
            }
        }

        [HttpGet]
        [Route("api/calendar/day-status")]
        public IHttpActionResult GetCalendarDayStatus(string date = null)
        {
            try
            {
                DateTime targetDate = DateTime.Today;
                if (!string.IsNullOrWhiteSpace(date) && DateTime.TryParse(date, out DateTime parsed))
                {
                    targetDate = parsed.Date;
                }

                using (var db = new AppDbContext())
                {
                    var status = CalendarHelper.GetDayStatus(db, targetDate);
                    return Ok(status);
                }
            }
            catch (Exception ex)
            {
                LogError("GetCalendarDayStatus ERROR: " + ex.Message);
                return InternalServerError(ex);
            }
        }

        // ─────────────────────────────────────────────────────────────────────
        // ATTENDANCE THRESHOLD SETTINGS (Required Min Attendance Percentage)
        // ─────────────────────────────────────────────────────────────────────

        private static int EnsureAndGetMinAttendancePercent(AppDbContext db)
        {
            db.Database.ExecuteSqlCommand(@"
                IF OBJECT_ID('dbo.AppSettings', 'U') IS NULL
                BEGIN
                    CREATE TABLE dbo.AppSettings (
                        setting_key NVARCHAR(50) NOT NULL PRIMARY KEY,
                        setting_value NVARCHAR(100) NOT NULL
                    );
                    INSERT INTO dbo.AppSettings (setting_key, setting_value) VALUES ('MinAttendancePercent', '75');
                END");

            var val = db.Database.SqlQuery<string>(
                "SELECT TOP 1 setting_value FROM dbo.AppSettings WHERE setting_key = 'MinAttendancePercent'"
            ).FirstOrDefault();

            if (int.TryParse(val, out int pct) && pct >= 1 && pct <= 100)
                return pct;

            return 75;
        }

        private static void SaveMinAttendancePercent(AppDbContext db, int pct)
        {
            EnsureAndGetMinAttendancePercent(db);
            db.Database.ExecuteSqlCommand(@"
                IF EXISTS (SELECT 1 FROM dbo.AppSettings WHERE setting_key = 'MinAttendancePercent')
                    UPDATE dbo.AppSettings SET setting_value = @val WHERE setting_key = 'MinAttendancePercent'
                ELSE
                    INSERT INTO dbo.AppSettings (setting_key, setting_value) VALUES ('MinAttendancePercent', @val)",
                new SqlParameter("@val", pct.ToString()));
        }

        [HttpGet]
        [Route("api/settings/attendance-threshold")]
        public IHttpActionResult GetAttendanceThreshold()
        {
            try
            {
                using (var db = new AppDbContext())
                {
                    int minPct = EnsureAndGetMinAttendancePercent(db);
                    return Ok(new { minPercentage = minPct });
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }

        [HttpPost]
        [Route("api/admin/settings/attendance-threshold")]
        public IHttpActionResult UpdateAttendanceThreshold([FromBody] JObject body)
        {
            try
            {
                if (body == null) return BadRequest("Request body is required.");
                var raw = body["minPercentage"] ?? body["MinPercentage"];
                if (raw == null || !int.TryParse(raw.ToString(), out int pct) || pct < 1 || pct > 100)
                {
                    return BadRequest("minPercentage must be a whole number between 1 and 100.");
                }

                using (var db = new AppDbContext())
                {
                    SaveMinAttendancePercent(db, pct);
                    return Ok(new { message = $"Minimum required attendance updated to {pct}%.", minPercentage = pct });
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }

        // ─────────────────────────────────────────────────────────────────────
        // ADMIN VIEW TIMETABLE ENDPOINTS
        // ─────────────────────────────────────────────────────────────────────

        private static string ExtractSemesterNumber(string semesterLabel)
        {
            if (string.IsNullOrWhiteSpace(semesterLabel)) return null;
            var m = Regex.Match(semesterLabel, @"\d+");
            return m.Success ? m.Value : null;
        }

        private static bool SectionMatchesSemester(string secName, string semNum)
        {
            if (string.IsNullOrWhiteSpace(semNum)) return true;
            if (string.IsNullOrWhiteSpace(secName)) return false;
            return Regex.IsMatch(secName, $@"(?:^|[^0-9]){Regex.Escape(semNum)}(?:[^0-9]|$)");
        }

        [HttpGet]
        [Route("api/admin/teachers")]
        public IHttpActionResult GetAllTeachers()
        {
            try
            {
                using (var db = new AppDbContext())
                {
                    var list = db.Teachers
                        .OrderBy(t => t.Name)
                        .Select(t => new { t.Tid, t.Name, Role = t.Designation })
                        .ToList();
                    return Ok(list);
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }

        [HttpGet]
        [Route("api/admin/sections")]
        public IHttpActionResult GetAdminSections(string sessionName = null, string semester = null)
        {
            try
            {
                using (var db = new AppDbContext())
                {
                    var allRows = (from s in db.Sections
                                   join sn in db.Sessions on s.session_id equals sn.session_id into gSn
                                   from sn in gSn.DefaultIfEmpty()
                                   select new { s.sec_name, SessionName = sn != null ? sn.session_name : null }).ToList();

                    var rows = allRows;
                    if (!string.IsNullOrWhiteSpace(sessionName))
                    {
                        string normSess = sessionName.Trim();
                        var bySess = allRows.Where(x => string.Equals((x.SessionName ?? "").Trim(), normSess, StringComparison.OrdinalIgnoreCase)).ToList();
                        if (bySess.Count > 0) rows = bySess;
                    }

                    string semNum = ExtractSemesterNumber(semester);
                    var raw = rows.Select(x => x.sec_name).Where(n => !string.IsNullOrWhiteSpace(n)).Distinct().ToList();
                    var filtered = raw
                        .Where(name => SectionMatchesSemester(name, semNum))
                        .OrderBy(name => name)
                        .ToList();

                    if (filtered.Count == 0 && !string.IsNullOrWhiteSpace(semNum))
                    {
                        // Fallback to all sections matching semester across sessions, or all sections
                        var acrossSessions = allRows
                            .Select(x => x.sec_name)
                            .Where(n => !string.IsNullOrWhiteSpace(n) && SectionMatchesSemester(n, semNum))
                            .Distinct()
                            .OrderBy(n => n)
                            .ToList();
                        filtered = acrossSessions.Count > 0
                            ? acrossSessions
                            : allRows.Select(x => x.sec_name).Where(n => !string.IsNullOrWhiteSpace(n)).Distinct().OrderBy(n => n).ToList();
                    }

                    return Ok(filtered);
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }

        [HttpGet]
        [Route("api/admin/timetable")]
        public IHttpActionResult GetAdminTimetable(int? teacherId = null, string sectionName = null, string sessionName = null)
        {
            try
            {
                using (var db = new AppDbContext())
                {
                    var query = from t in db.TimeTables
                                join s in db.Sections on t.sec_id equals s.sec_id
                                join c in db.Courses on s.course_id equals c.course_id
                                join trSlot in db.Teachers on t.Tid equals trSlot.Tid into gTrSlot
                                from trSlot in gTrSlot.DefaultIfEmpty()
                                join trSlotAsst in db.Teachers on t.Assistant_Tid equals trSlotAsst.Tid into gTrSlotAsst
                                from trSlotAsst in gTrSlotAsst.DefaultIfEmpty()
                                join tr in db.Teachers on s.Tid equals tr.Tid into gTr
                                from tr in gTr.DefaultIfEmpty()
                                join trAsst in db.Teachers on s.Assistant_Tid equals trAsst.Tid into gTrAsst
                                from trAsst in gTrAsst.DefaultIfEmpty()
                                join sn in db.Sessions on s.session_id equals sn.session_id into gSn
                                from sn in gSn.DefaultIfEmpty()
                                select new
                                {
                                    t.timetable_id,
                                    t.Day,
                                    t.Time,
                                    t.venue,
                                    Course = c.course_name,
                                    Section = s.sec_name,
                                    SessionName = sn != null ? sn.session_name : "N/A",
                                    SlotTid = t.Tid,
                                    SlotAsstTid = t.Assistant_Tid,
                                    SecTid = s.Tid,
                                    SecAsstTid = s.Assistant_Tid,
                                    SlotMainName = trSlot != null ? trSlot.Name : null,
                                    SlotAsstName = trSlotAsst != null ? trSlotAsst.Name : null,
                                    SecMainName = tr != null ? tr.Name : null,
                                    SecAsstName = trAsst != null ? trAsst.Name : null
                                };

                    if (teacherId.HasValue && teacherId.Value > 0)
                    {
                        int tid = teacherId.Value;
                        query = query.Where(x =>
                            x.SlotTid == tid || x.SlotAsstTid == tid ||
                            (x.SlotTid == null && x.SecTid == tid) ||
                            (x.SlotAsstTid == null && x.SecAsstTid == tid));
                    }

                    if (!string.IsNullOrWhiteSpace(sectionName))
                    {
                        string sec = sectionName.Trim();
                        query = query.Where(x => x.Section == sec);
                    }

                    if (!string.IsNullOrWhiteSpace(sessionName))
                    {
                        string sess = sessionName.Trim();
                        query = query.Where(x => x.SessionName == sess);
                    }

                    var dayOrder = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase)
                    {
                        { "Monday", 1 }, { "Tuesday", 2 }, { "Wednesday", 3 },
                        { "Thursday", 4 }, { "Friday", 5 }, { "Saturday", 6 }, { "Sunday", 7 }
                    };

                    var items = query.ToList().Select(x =>
                    {
                        string mainT = !string.IsNullOrWhiteSpace(x.SlotMainName) ? x.SlotMainName : x.SecMainName;
                        string asstT = !string.IsNullOrWhiteSpace(x.SlotAsstName) ? x.SlotAsstName : x.SecAsstName;
                        string teacherDisplay = !string.IsNullOrWhiteSpace(mainT) && !string.IsNullOrWhiteSpace(asstT) && !string.Equals(mainT, asstT, StringComparison.OrdinalIgnoreCase)
                            ? $"{mainT} & {asstT}"
                            : (!string.IsNullOrWhiteSpace(mainT) ? mainT : (!string.IsNullOrWhiteSpace(asstT) ? asstT : "Faculty Member"));

                        return new
                        {
                            Id = x.timetable_id,
                            Day = (x.Day ?? "").Trim(),
                            Time = (x.Time ?? "").Trim(),
                            Venue = (x.venue ?? "").Trim(),
                            Course = x.Course ?? "",
                            Section = x.Section ?? "",
                            Teacher = teacherDisplay,
                            SessionName = x.SessionName
                        };
                    })
                    .OrderBy(x => dayOrder.ContainsKey(x.Day) ? dayOrder[x.Day] : 99)
                    .ThenBy(x => x.Time)
                    .ToList();

                    return Ok(items);
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }

        // ─────────────────────────────────────────────────────────────────────
        // ADMIN VIEW ATTENDANCE ENDPOINTS
        // ─────────────────────────────────────────────────────────────────────

        [HttpGet]
        [Route("api/admin/attendance/filters")]
        public IHttpActionResult GetAdminAttendanceFilters(string sessionName = null, string semester = null, string sectionName = null)
        {
            try
            {
                using (var db = new AppDbContext())
                {
                    var sessions = db.Sessions
                        .OrderByDescending(s => s.session_id)
                        .Select(s => s.session_name)
                        .Where(s => s != null && s != "")
                        .Distinct()
                        .ToList();

                    var secQuery = from s in db.Sections
                                   join c in db.Courses on s.course_id equals c.course_id
                                   join sn in db.Sessions on s.session_id equals sn.session_id into gSn
                                   from sn in gSn.DefaultIfEmpty()
                                   select new
                                   {
                                       s.sec_name,
                                       c.course_name,
                                       SessionName = sn != null ? sn.session_name : null
                                   };

                    var allSecRows = secQuery.ToList();

                    if (!string.IsNullOrWhiteSpace(sessionName))
                    {
                        string sess = sessionName.Trim();
                        allSecRows = allSecRows.Where(r => string.Equals(r.SessionName, sess, StringComparison.OrdinalIgnoreCase)).ToList();
                    }

                    string semNum = ExtractSemesterNumber(semester);
                    if (!string.IsNullOrWhiteSpace(semNum))
                    {
                        allSecRows = allSecRows.Where(r => SectionMatchesSemester(r.sec_name, semNum)).ToList();
                    }

                    var sections = allSecRows
                        .Select(r => r.sec_name)
                        .Where(n => !string.IsNullOrWhiteSpace(n))
                        .Distinct()
                        .OrderBy(n => n)
                        .ToList();

                    if (!string.IsNullOrWhiteSpace(sectionName))
                    {
                        string sec = sectionName.Trim();
                        allSecRows = allSecRows.Where(r => string.Equals(r.sec_name, sec, StringComparison.OrdinalIgnoreCase)).ToList();
                    }

                    var courses = allSecRows
                        .Select(r => r.course_name)
                        .Where(n => !string.IsNullOrWhiteSpace(n))
                        .Distinct()
                        .OrderBy(n => n)
                        .ToList();

                    return Ok(new { sessions, sections, courses });
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }

        [HttpGet]
        [Route("api/admin/attendance/overview")]
        public IHttpActionResult GetAdminAttendanceOverview(string sessionName = null, string semester = null, string sectionName = null, string courseName = null)
        {
            try
            {
                using (var db = new AppDbContext())
                {
                    int minPct = EnsureAndGetMinAttendancePercent(db);

                    var attQuery = from a in db.Attendances
                                   join e in db.Enrollments on a.Eid equals e.Eid
                                   join st in db.Students on e.sid equals st.sid
                                   join s in db.Sections on e.sec_id equals s.sec_id
                                   join c in db.Courses on s.course_id equals c.course_id
                                   join sn1 in db.Sessions on e.session_id equals sn1.session_id into gSn1
                                   from sn1 in gSn1.DefaultIfEmpty()
                                   join sn2 in db.Sessions on s.session_id equals sn2.session_id into gSn2
                                   from sn2 in gSn2.DefaultIfEmpty()
                                   select new
                                   {
                                       st.sid,
                                       st.Name,
                                       s.sec_name,
                                       c.course_name,
                                       a.status,
                                       SessionName = sn1 != null ? sn1.session_name : (sn2 != null ? sn2.session_name : null)
                                   };

                    var rows = attQuery.ToList();

                    if (!string.IsNullOrWhiteSpace(sessionName))
                    {
                        string sess = sessionName.Trim();
                        rows = rows.Where(r => string.Equals(r.SessionName, sess, StringComparison.OrdinalIgnoreCase)).ToList();
                    }

                    string semNum = ExtractSemesterNumber(semester);
                    if (!string.IsNullOrWhiteSpace(semNum))
                    {
                        rows = rows.Where(r => SectionMatchesSemester(r.sec_name, semNum)).ToList();
                    }

                    if (!string.IsNullOrWhiteSpace(sectionName))
                    {
                        string sec = sectionName.Trim();
                        rows = rows.Where(r => string.Equals(r.sec_name, sec, StringComparison.OrdinalIgnoreCase)).ToList();
                    }

                    if (!string.IsNullOrWhiteSpace(courseName))
                    {
                        string crs = courseName.Trim();
                        rows = rows.Where(r => string.Equals(r.course_name, crs, StringComparison.OrdinalIgnoreCase)).ToList();
                    }

                    var students = rows
                        .GroupBy(r => new { r.sid, r.Name })
                        .Select(g =>
                        {
                            int total = g.Count();
                            int attended = g.Count(x => string.Equals(x.status, "Present", StringComparison.OrdinalIgnoreCase));
                            double pct = total > 0 ? Math.Round((attended * 100.0) / total, 1) : 0.0;
                            return new
                            {
                                id = g.Key.sid,
                                name = g.Key.Name ?? "Student",
                                roll = g.Key.sid,
                                section = g.Select(x => x.sec_name).FirstOrDefault() ?? "",
                                attended,
                                total,
                                percent = pct,
                                isBelowThreshold = pct < minPct
                            };
                        })
                        .OrderBy(x => x.roll)
                        .ToList();

                    return Ok(new { minPercentage = minPct, students });
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }
    }
}
