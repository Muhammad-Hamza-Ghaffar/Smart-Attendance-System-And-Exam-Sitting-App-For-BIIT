using Newtonsoft.Json.Linq;
using SmartAttendance_API.DAL;
using SmartAttendance_API.Models;
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Web.Http;
using System.Web.Http.Cors;

namespace SmartAttendance_API.Controllers
{
    [EnableCors(origins: "*", headers: "*", methods: "*")]
    public class AttendanceController : ApiController
    {
        private static string ComputeSha256Hash(string rawData)
        {
            using (System.Security.Cryptography.SHA256 sha256 = System.Security.Cryptography.SHA256.Create())
            {
                byte[] bytes = sha256.ComputeHash(System.Text.Encoding.UTF8.GetBytes(rawData));
                System.Text.StringBuilder builder = new System.Text.StringBuilder();
                for (int i = 0; i < bytes.Length; i++)
                {
                    builder.Append(bytes[i].ToString("x2"));
                }
                return builder.ToString();
            }
        }

        [HttpPost]
        [Route("api/attendance/mark")]
        public IHttpActionResult MarkAttendance([FromBody] JObject data)
        {
            if (data == null)
                return BadRequest("Invalid attendance data");

            // Parse secId safely (handles int, "306", "306, 307", or array)
            string rawSecId = data["SecId"]?.ToString() ?? "";
            var secIdList = rawSecId
                .Split(new[] { ',', ';', ' ' }, StringSplitOptions.RemoveEmptyEntries)
                .Select(s => int.TryParse(s.Trim(), out int val) ? val : 0)
                .Where(v => v > 0)
                .Distinct()
                .ToList();

            if (secIdList.Count == 0)
                return BadRequest("Invalid section ID");

            int primarySecId = secIdList[0];

            // Optional TimetableId to uniquely identify multiple classes of same course on the same date
            int? timetableId = null;
            if (data["TimetableId"] != null && int.TryParse(data["TimetableId"].ToString(), out int ttVal) && ttVal > 0)
            {
                timetableId = ttVal;
            }
            string rawTimeSlot = data["TimeSlot"]?.ToString() ?? "";

            DateTime date = Convert.ToDateTime(data["Date"]);
            var studentsToken = data["Students"] as JArray;
            if (studentsToken == null || studentsToken.Count == 0)
                return BadRequest("Invalid attendance data");

            try
            {
                using (var db = new AppDbContext())
                {
                    // Smart TimetableId resolution if client did not pass TimetableId explicitly
                    if (!timetableId.HasValue || timetableId.Value <= 0)
                    {
                        string dayOfWeek = date.ToString("dddd", System.Globalization.CultureInfo.InvariantCulture).ToLowerInvariant();
                        var availableSlots = db.TimeTables
                            .Where(t => t.sec_id.HasValue && secIdList.Contains(t.sec_id.Value) && t.Day.ToLower() == dayOfWeek)
                            .OrderBy(t => t.Time)
                            .Select(t => new { t.timetable_id, t.Time, t.venue })
                            .ToList();

                        if (!string.IsNullOrWhiteSpace(rawTimeSlot))
                        {
                            string normRaw = rawTimeSlot.Replace(" ", "").ToLowerInvariant();
                            var timeMatched = availableSlots.FirstOrDefault(s => (s.Time ?? "").Replace(" ", "").ToLowerInvariant() == normRaw)
                                           ?? availableSlots.FirstOrDefault(s => string.Equals((s.Time ?? "").Trim(), rawTimeSlot.Trim(), StringComparison.OrdinalIgnoreCase));
                            if (timeMatched != null && timeMatched.timetable_id > 0)
                            {
                                timetableId = timeMatched.timetable_id;
                            }
                        }

                        if (!timetableId.HasValue && availableSlots.Count == 1)
                        {
                            timetableId = availableSlots[0].timetable_id;
                        }
                        else if (!timetableId.HasValue && availableSlots.Count > 1)
                        {
                            // Pick the first slot that has not yet had attendance marked for this date
                            foreach (var cand in availableSlots)
                            {
                                int candId = cand.timetable_id;
                                bool alreadyMarked = (from a in db.Attendances
                                                      join e in db.Enrollments on a.Eid equals e.Eid
                                                      where e.sec_id.HasValue && secIdList.Contains(e.sec_id.Value)
                                                         && a.att_date == date.Date
                                                         && a.timetable_id == candId
                                                      select a.att_id).Any();
                                if (!alreadyMarked)
                                {
                                    timetableId = candId;
                                    break;
                                }
                            }
                            if (!timetableId.HasValue) timetableId = availableSlots[0].timetable_id;
                        }
                    }

                    // 7-Day Attendance Locking Rule (with clock-skew buffer of 1 day)
                    int daysDiff = (DateTime.Today - date.Date).Days;
                    if (daysDiff > 7)
                    {
                        return BadRequest("Attendance is LOCKED. Attendance cannot be marked for classes older than 7 days.");
                    }
                    if (daysDiff < -1)
                    {
                        return BadRequest("Attendance cannot be marked for future dates.");
                    }

                    // Calculate week_no (1 to 16) based on semester start date
                    var semStartDate = (from sec in db.Sections
                                        where secIdList.Contains(sec.sec_id)
                                        join s in db.Sessions on sec.session_id equals s.session_id into gS
                                        from s in gS.DefaultIfEmpty()
                                        join tt in db.TimeTables on sec.sec_id equals tt.sec_id into gTt
                                        from tt in gTt.DefaultIfEmpty()
                                        where (s != null && s.start_date != null) || (tt != null && tt.semester_start_date != null)
                                        select (DateTime?)(s.start_date ?? tt.semester_start_date)).FirstOrDefault() ?? new DateTime(2026, 9, 2);

                    int weekNo = 1;
                    int diffDays = (date.Date - semStartDate.Date).Days;
                    if (diffDays >= 0)
                    {
                        weekNo = (diffDays / 7) + 1;
                        if (weekNo > 16) weekNo = 16;
                    }

                    int maxAttId = db.Attendances.Select(a => (int?)a.att_id).Max() ?? 0;

                    foreach (var student in studentsToken)
                    {
                        string studentId = student["StudentId"]?.ToString() ?? "";
                        string status = student["Status"]?.ToString() ?? "Present";

                        // Get Eid from sid and sec_id (checking all merged section IDs for this slot)
                        var enrollment = db.Enrollments.FirstOrDefault(e => e.sid == studentId && e.sec_id.HasValue && secIdList.Contains(e.sec_id.Value));
                        if (enrollment != null)
                        {
                            int eid = enrollment.Eid;

                            // Check existing attendance for this student on this date AND this specific timetable class slot
                            var existing = db.Attendances.FirstOrDefault(a => a.Eid == eid && a.att_date == date.Date
                                && (a.timetable_id == timetableId || (timetableId == null && a.timetable_id == null)));

                            if (existing == null)
                            {
                                maxAttId++;
                                db.Attendances.Add(new Attendance
                                {
                                    att_id = maxAttId,
                                    Eid = eid,
                                    att_date = date.Date,
                                    status = status,
                                    timetable_id = timetableId,
                                    week_no = weekNo
                                });
                            }
                            else
                            {
                                existing.status = status;
                                existing.week_no = weekNo;
                            }
                        }
                    }

                    db.SaveChanges();

                    // 1. Fetch previous Bid for this section, date, and specific slot
                    int? previousBid = (from a in db.Attendances
                                        join e in db.Enrollments on a.Eid equals e.Eid
                                        where e.sec_id.HasValue && secIdList.Contains(e.sec_id.Value)
                                           && a.att_date == date.Date
                                           && (a.timetable_id == timetableId || (timetableId == null && a.timetable_id == null))
                                           && a.Bid != null
                                        select (int?)a.Bid).FirstOrDefault();

                    // 2. Fetch all student attendance rows for this section, date, and slot
                    var recordsList = (from a in db.Attendances
                                       join e in db.Enrollments on a.Eid equals e.Eid
                                       where e.sec_id.HasValue && secIdList.Contains(e.sec_id.Value)
                                          && a.att_date == date.Date
                                          && (a.timetable_id == timetableId || (timetableId == null && a.timetable_id == null))
                                       orderby e.sid ascending
                                       select new { e.sid, a.status }).ToList()
                                       .Select(r => $"{r.sid}:{r.status}").ToList();

                    // 3. Compute SHA-256 hash of section, date, week, and slot
                    string canonical = $"SecId:{primarySecId}|Date:{date:yyyy-MM-dd}|Week:{weekNo}|Slot:{timetableId}|Records:{string.Join(";", recordsList)}";
                    string hashData = ComputeSha256Hash(canonical);

                    // 4. Insert into Attendance_Block
                    var block = new Attendance_Block
                    {
                        hash_data = hashData,
                        PreviousBid = previousBid
                    };
                    db.Attendance_Blocks.Add(block);
                    db.SaveChanges();

                    int newBid = block.Bid;

                    // 5. Update Attendance table with new Bid
                    var rowsToUpdate = (from a in db.Attendances
                                        join e in db.Enrollments on a.Eid equals e.Eid
                                        where e.sec_id.HasValue && secIdList.Contains(e.sec_id.Value)
                                           && a.att_date == date.Date
                                           && (a.timetable_id == timetableId || (timetableId == null && a.timetable_id == null))
                                        select a).ToList();

                    foreach (var r in rowsToUpdate)
                    {
                        r.Bid = newBid;
                    }
                    db.SaveChanges();

                    // 6. Replicate attendance block to distributed P2P Node.js Blockchain
                    var p2pResult = BlockchainClient.AddBlock(new
                    {
                        action = "MARK",
                        bid = newBid,
                        secId = primarySecId,
                        timetableId = timetableId,
                        date = date.ToString("yyyy-MM-dd"),
                        weekNo = weekNo,
                        sqlHash = hashData,
                        records = recordsList
                    });

                    return Ok(new
                    {
                        message = "Attendance marked successfully",
                        bid = newBid,
                        week_no = weekNo,
                        timetable_id = timetableId,
                        hash_data = hashData,
                        previous_bid = previousBid,
                        p2p_synced = p2pResult != null
                    });
                }
            }
            catch (Exception ex)
            {
                try { File.AppendAllText("D:\\Fyp_Project\\AdminErrorLog.txt", $"{DateTime.Now}: MarkAttendance ERROR: {ex.Message}\n{ex.StackTrace}" + Environment.NewLine); } catch { }
                return InternalServerError(ex);
            }
        }

        [HttpGet]
        [Route("api/attendance/student/{id}")]
        public IHttpActionResult GetStudentAttendance(string id)
        {
            try
            {
                using (var db = new AppDbContext())
                {
                    var rawList = (from a in db.Attendances
                                   join e in db.Enrollments on a.Eid equals e.Eid
                                   join s in db.Sections on e.sec_id equals s.sec_id
                                   join c in db.Courses on s.course_id equals c.course_id
                                   join t in db.TimeTables on a.timetable_id equals t.timetable_id into gT
                                   from t in gT.DefaultIfEmpty()
                                   join trSlot in db.Teachers on t.Tid equals trSlot.Tid into gTrSlot
                                   from trSlot in gTrSlot.DefaultIfEmpty()
                                   join trSlotAsst in db.Teachers on t.Assistant_Tid equals trSlotAsst.Tid into gTrSlotAsst
                                   from trSlotAsst in gTrSlotAsst.DefaultIfEmpty()
                                   join tr in db.Teachers on s.Tid equals tr.Tid into gTr
                                   from tr in gTr.DefaultIfEmpty()
                                   join trAsst in db.Teachers on s.Assistant_Tid equals trAsst.Tid into gTrAsst
                                   from trAsst in gTrAsst.DefaultIfEmpty()
                                   join sn1 in db.Sessions on e.session_id equals sn1.session_id into gSn1
                                   from sn1 in gSn1.DefaultIfEmpty()
                                   join sn2 in db.Sessions on s.session_id equals sn2.session_id into gSn2
                                   from sn2 in gSn2.DefaultIfEmpty()
                                   where e.sid == id
                                   select new
                                   {
                                       AttId = a.att_id,
                                       Eid = a.Eid ?? 0,
                                       Date = a.att_date,
                                       Status = a.status,
                                       Subject = c.course_name,
                                       SecName = s.sec_name,
                                       Time = t != null ? t.Time : null,
                                       Venue = t != null ? t.venue : null,
                                       SlotMainTeacher = trSlot != null ? trSlot.Name : null,
                                       SlotAsstTeacher = trSlotAsst != null ? trSlotAsst.Name : null,
                                       SecMainTeacher = tr != null ? tr.Name : null,
                                       SecAsstTeacher = trAsst != null ? trAsst.Name : null,
                                       SessionName = sn1 != null ? sn1.session_name : (sn2 != null ? sn2.session_name : "N/A"),
                                       SessionId = e.session_id ?? s.session_id
                                   }).ToList();

                    var list = rawList.Select(x =>
                    {
                        string mainTeacher = !string.IsNullOrWhiteSpace(x.SlotMainTeacher) ? x.SlotMainTeacher.Trim() : x.SecMainTeacher?.Trim();
                        string asstTeacher = !string.IsNullOrWhiteSpace(x.SlotAsstTeacher) ? x.SlotAsstTeacher.Trim() : x.SecAsstTeacher?.Trim();

                        string teacherName;
                        if (!string.IsNullOrWhiteSpace(mainTeacher) && !string.IsNullOrWhiteSpace(asstTeacher) &&
                            !string.Equals(mainTeacher, asstTeacher, StringComparison.OrdinalIgnoreCase))
                        {
                            teacherName = $"{mainTeacher} & {asstTeacher}";
                        }
                        else if (!string.IsNullOrWhiteSpace(mainTeacher))
                        {
                            teacherName = mainTeacher;
                        }
                        else if (!string.IsNullOrWhiteSpace(asstTeacher))
                        {
                            teacherName = asstTeacher;
                        }
                        else
                        {
                            teacherName = "Faculty Member";
                        }

                        string secName = x.SecName ?? "";
                        string venue = x.Venue ?? "";
                        string subject = x.Subject ?? "";
                        bool isLab = secName.IndexOf("lab", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                     venue.IndexOf("lab", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                     subject.IndexOf("lab", StringComparison.OrdinalIgnoreCase) >= 0;

                        return new
                        {
                            x.AttId,
                            x.Eid,
                            x.Date,
                            x.Status,
                            Subject = subject,
                            Teacher = teacherName,
                            SecName = secName,
                            Time = (x.Time ?? "").Trim(),
                            Venue = venue.Trim(),
                            SlotType = isLab ? "Lab" : "Lecture",
                            x.SessionName,
                            x.SessionId
                        };
                    }).ToList();

                    return Ok(list);
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }

        [HttpGet]
        [Route("api/attendance/section/{secId}")]
        public IHttpActionResult GetSectionAttendance(string secId)
        {
            try
            {
                var list = new List<object>();
                if (string.IsNullOrWhiteSpace(secId)) return Ok(list);

                var idList = secId.Split(new[] { ',', ';', ' ' }, StringSplitOptions.RemoveEmptyEntries)
                                  .Select(s => int.TryParse(s.Trim(), out int val) ? val : 0)
                                  .Where(v => v > 0)
                                  .Distinct()
                                  .ToList();

                if (idList.Count == 0) return Ok(list);

                using (var db = new AppDbContext())
                {
                    // 1. Get all students enrolled in these section(s)
                    var rawStudents = (from e in db.Enrollments
                                       where e.sec_id.HasValue && idList.Contains(e.sec_id.Value)
                                       join st in db.Students on e.sid equals st.sid
                                       join s in db.Sections on e.sec_id equals s.sec_id
                                       orderby s.sec_name, st.sid
                                       select new
                                       {
                                           st.sid,
                                           st.Name,
                                           st.Email,
                                           s.course_id,
                                           s.sec_name,
                                           e.Eid
                                       }).Distinct().ToList();

                    // Precalculate overall course percentage for these students
                    var allStudentIds = rawStudents.Select(s => s.sid).Distinct().ToList();
                    var courseIds = rawStudents.Where(s => s.course_id.HasValue).Select(s => s.course_id.Value).Distinct().ToList();

                    var courseAttendance = (from a2 in db.Attendances
                                            join e2 in db.Enrollments on a2.Eid equals e2.Eid
                                            join s2 in db.Sections on e2.sec_id equals s2.sec_id
                                            where allStudentIds.Contains(e2.sid) && s2.course_id.HasValue && courseIds.Contains(s2.course_id.Value)
                                            select new
                                            {
                                                e2.sid,
                                                CourseId = s2.course_id.Value,
                                                a2.status
                                            }).ToList();

                    var studentCoursePctMap = courseAttendance
                        .GroupBy(x => $"{x.sid}|{x.CourseId}")
                        .ToDictionary(
                            g => g.Key,
                            g =>
                            {
                                int total = g.Count();
                                int present = g.Count(x => x.status == "Present");
                                return total > 0 ? Math.Round((double)present / total * 100, 1) : 0.0;
                            });

                    // 2. Get all attendance records for these section(s) with slot and week info
                    var rawAtt = (from a in db.Attendances
                                  join e in db.Enrollments on a.Eid equals e.Eid
                                  where e.sec_id.HasValue && idList.Contains(e.sec_id.Value)
                                  join tt in db.TimeTables on a.timetable_id equals tt.timetable_id into gTt
                                  from tt in gTt.DefaultIfEmpty()
                                  orderby a.att_date descending, a.timetable_id ascending
                                  select new
                                  {
                                      a.att_id,
                                      e.sid,
                                      e.sec_id,
                                      a.att_date,
                                      a.status,
                                      a.picture_proof,
                                      a.timetable_id,
                                      a.week_no,
                                      ttTime = tt != null ? tt.Time : null,
                                      ttDay = tt != null ? tt.Day : null
                                  }).ToList();

                    var timetablesBySec = db.TimeTables.Where(t => t.sec_id.HasValue && idList.Contains(t.sec_id.Value)).ToList();

                    var attendanceList = new List<dynamic>();
                    foreach (var a in rawAtt)
                    {
                        int wNo = a.week_no.HasValue
                            ? a.week_no.Value
                            : Math.Max(1, Math.Min(16, (int)Math.Floor((a.att_date - new DateTime(2026, 9, 2)).TotalDays / 7.0) + 1));

                        string dayName = a.ttDay ?? a.att_date.ToString("dddd");
                        string timeSlot = a.ttTime;
                        if (string.IsNullOrEmpty(timeSlot))
                        {
                            var matchTt = timetablesBySec.FirstOrDefault(t => t.sec_id == a.sec_id && string.Equals(t.Day, dayName, StringComparison.OrdinalIgnoreCase));
                            timeSlot = matchTt != null ? matchTt.Time : "3:00 - 4:00";
                        }

                        attendanceList.Add(new
                        {
                            AttId = a.att_id,
                            StudentId = a.sid,
                            Date = a.att_date,
                            Status = a.status,
                            PictureProof = a.picture_proof,
                            TimetableId = a.timetable_id,
                            timetable_id = a.timetable_id,
                            WeekNo = wNo,
                            TimeSlot = timeSlot,
                            Day = dayName,
                            LectureNo = 1
                        });
                    }

                    foreach (var st in rawStudents)
                    {
                        string stSid = st.sid;
                        var rawStAtt = attendanceList.Where(a => (string)a.StudentId == stSid).ToList();

                        // Assign LectureNo within each Week
                        var byWeek = rawStAtt.GroupBy(a => (int)a.WeekNo);
                        var stAttendance = new List<dynamic>();
                        foreach (var wGroup in byWeek)
                        {
                            var sorted = wGroup.OrderBy(x => (DateTime)x.Date).ThenBy(x => (int?)x.TimetableId ?? 0).ToList();
                            for (int i = 0; i < sorted.Count; i++)
                            {
                                var item = sorted[i];
                                stAttendance.Add(new
                                {
                                    AttId = item.AttId,
                                    StudentId = item.StudentId,
                                    Date = item.Date,
                                    Status = item.Status,
                                    PictureProof = item.PictureProof,
                                    TimetableId = item.TimetableId,
                                    timetable_id = item.TimetableId,
                                    WeekNo = item.WeekNo,
                                    TimeSlot = item.TimeSlot,
                                    Day = item.Day,
                                    LectureNo = i + 1
                                });
                            }
                        }
                        stAttendance = stAttendance.OrderByDescending(a => (DateTime)a.Date).ThenBy(a => (int?)a.TimetableId ?? 0).ToList();

                        int presentCount = stAttendance.Count(a => a.Status == "Present");
                        int totalCount = stAttendance.Count;

                        double fallbackPct = 0.0;
                        if (st.course_id.HasValue && studentCoursePctMap.TryGetValue($"{stSid}|{st.course_id.Value}", out var p))
                        {
                            fallbackPct = p;
                        }

                        double percentage = totalCount > 0
                            ? Math.Round((double)presentCount / totalCount * 100, 1)
                            : fallbackPct;

                        list.Add(new
                        {
                            StudentId = stSid,
                            Name = st.Name,
                            Email = st.Email,
                            RollNo = stSid,
                            SectionName = st.sec_name,
                            SecName = st.sec_name,
                            Percentage = percentage,
                            TotalClasses = totalCount,
                            PresentCount = presentCount,
                            Attendance = stAttendance
                        });
                    }
                }

                return Ok(list);
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }

        [HttpGet]
        [Route("api/attendance/section/{secId}/weeks")]
        public IHttpActionResult GetSectionWeeks(string secId)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(secId)) return BadRequest("Section ID required");

                var idList = secId.Split(new[] { ',', ';', ' ' }, StringSplitOptions.RemoveEmptyEntries)
                                  .Select(s => int.TryParse(s.Trim(), out int val) ? val : 0)
                                  .Where(v => v > 0)
                                  .Distinct()
                                  .ToList();

                if (idList.Count == 0) return BadRequest("Invalid section ID");

                using (var db = new AppDbContext())
                {
                    // 1. Fetch semester start date
                    var semStartDate = (from sec in db.Sections
                                        where idList.Contains(sec.sec_id)
                                        join s in db.Sessions on sec.session_id equals s.session_id into gS
                                        from s in gS.DefaultIfEmpty()
                                        join tt in db.TimeTables on sec.sec_id equals tt.sec_id into gTt
                                        from tt in gTt.DefaultIfEmpty()
                                        where (s != null && s.start_date != null) || (tt != null && tt.semester_start_date != null)
                                        select (DateTime?)(s.start_date ?? tt.semester_start_date)).FirstOrDefault() ?? new DateTime(2026, 9, 2);

                    // Helper to parse start time in minutes (e.g. "8:30 - 9:30" -> 510, "3:00 - 4:00" -> 900)
                    int ParseTimeMinutes(string timeStr)
                    {
                        if (string.IsNullOrWhiteSpace(timeStr)) return 0;
                        var startPart = timeStr.Split(new[] { '-', 't', 'o' }, StringSplitOptions.RemoveEmptyEntries).FirstOrDefault()?.Trim() ?? "";
                        var hm = startPart.Split(new[] { ':' }, StringSplitOptions.RemoveEmptyEntries);
                        if (hm.Length == 2 && int.TryParse(hm[0], out int h) && int.TryParse(hm[1], out int m))
                        {
                            if (h >= 1 && h <= 7) h += 12;
                            return h * 60 + m;
                        }
                        return 0;
                    }

                    // 1b. Load scheduled TimeTable slots for this section to compute Lecture 1, Lecture 2, Lab labels
                    var scheduledSlots = db.TimeTables
                                           .Where(t => t.sec_id.HasValue && idList.Contains(t.sec_id.Value))
                                           .OrderBy(t => t.Day).ThenBy(t => t.Time)
                                           .Select(t => new
                                           {
                                               TimetableId = t.timetable_id,
                                               Day = t.Day ?? "",
                                               Time = t.Time ?? "",
                                               Venue = t.venue ?? ""
                                           }).ToList();

                    var slotMetaMap = new Dictionary<int, dynamic>();
                    var daySlotsMap = new Dictionary<string, List<dynamic>>(StringComparer.OrdinalIgnoreCase);
                    var distinctSlotsList = new List<dynamic>();

                    var dayGroups = scheduledSlots.GroupBy(s => (s.Day ?? "").Trim().ToLowerInvariant());
                    foreach (var dGrp in dayGroups)
                    {
                        string dayName = dGrp.First().Day;
                        var timeGroups = dGrp
                            .GroupBy(s => (s.Time ?? "").Trim().ToLowerInvariant())
                            .OrderBy(tg => ParseTimeMinutes(tg.Key))
                            .ToList();

                        int totalLec = timeGroups.Count(tg => string.IsNullOrEmpty(tg.First().Venue) || tg.First().Venue.IndexOf("Lab", StringComparison.OrdinalIgnoreCase) < 0);
                        int totalLab = timeGroups.Count(tg => !string.IsNullOrEmpty(tg.First().Venue) && tg.First().Venue.IndexOf("Lab", StringComparison.OrdinalIgnoreCase) >= 0);

                        int lecSeq = 1;
                        int labSeq = 1;

                        var enrichedList = new List<dynamic>();
                        foreach (var tg in timeGroups)
                        {
                            var firstSlot = tg.First();
                            string venueStr = firstSlot.Venue;
                            bool isLab = !string.IsNullOrEmpty(venueStr) && venueStr.IndexOf("Lab", StringComparison.OrdinalIgnoreCase) >= 0;
                            string slotType = isLab ? "Lab" : "Lecture";
                            string slotLabel;
                            if (isLab)
                            {
                                slotLabel = totalLab > 1 ? $"Lab {labSeq++}" : "Lab";
                            }
                            else
                            {
                                slotLabel = totalLec > 1 ? $"Lecture {lecSeq++}" : "Lecture 1";
                            }

                            string timeStr = firstSlot.Time;
                            string dispName = $"{slotLabel} ({timeStr})";
                            var allTtIdsInGroup = tg.Select(s => s.TimetableId).Distinct().ToList();
                            int repTtId = allTtIdsInGroup[0];

                            var metaObj = new
                            {
                                TimetableId = repTtId,
                                AllTimetableIds = allTtIdsInGroup,
                                Day = dayName,
                                Time = timeStr,
                                Venue = venueStr,
                                SlotType = slotType,
                                SlotLabel = slotLabel,
                                DisplayName = dispName
                            };

                            foreach (var ttId in allTtIdsInGroup)
                            {
                                slotMetaMap[ttId] = metaObj;
                            }
                            enrichedList.Add(metaObj);
                            distinctSlotsList.Add(metaObj);
                        }

                        if (!string.IsNullOrEmpty(dGrp.Key))
                        {
                            daySlotsMap[dGrp.Key] = enrichedList;
                        }
                    }

                    // 2. Fetch all distinct lecture class sessions marked for this section
                    var rawMarkedList = (from a in db.Attendances
                                         join e in db.Enrollments on a.Eid equals e.Eid
                                         where e.sec_id.HasValue && idList.Contains(e.sec_id.Value)
                                         join tt in db.TimeTables on a.timetable_id equals tt.timetable_id into gTt
                                         from tt in gTt.DefaultIfEmpty()
                                         select new
                                         {
                                             a.att_date,
                                             a.timetable_id,
                                             a.week_no,
                                             Time = tt != null ? tt.Time : null,
                                             Day = tt != null ? tt.Day : null,
                                             Venue = tt != null ? tt.venue : null,
                                             a.status,
                                             a.picture_proof
                                         }).ToList();

                    var rawMarkedClasses = rawMarkedList
                        .GroupBy(a => new
                        {
                            class_date = a.att_date.Date,
                            a.timetable_id,
                            a.week_no,
                            Time = a.Time ?? "Regular Class",
                            Day = a.Day ?? a.att_date.ToString("dddd"),
                            Venue = a.Venue ?? ""
                        })
                        .Select(g =>
                        {
                            int? ttId = g.Key.timetable_id;
                            string dayName = g.Key.Day;
                            string timeSlot = g.Key.Time;
                            string venue = g.Key.Venue;

                            dynamic meta = null;
                            if (ttId.HasValue && slotMetaMap.TryGetValue(ttId.Value, out var m))
                            {
                                meta = m;
                            }
                            else if (daySlotsMap.TryGetValue(dayName.Trim().ToLowerInvariant(), out var dList))
                            {
                                meta = dList.FirstOrDefault(s => string.Equals(((string)s.Time).Trim(), timeSlot.Trim(), StringComparison.OrdinalIgnoreCase)) ?? dList.FirstOrDefault();
                            }

                            string sType = meta != null ? (string)meta.SlotType : ((venue.IndexOf("Lab", StringComparison.OrdinalIgnoreCase) >= 0) ? "Lab" : "Lecture");
                            string sLabel = meta != null ? (string)meta.SlotLabel : (sType == "Lab" ? "Lab" : "Lecture 1");
                            string dName = meta != null ? (string)meta.DisplayName : $"{sLabel} ({timeSlot})";
                            string vName = meta != null ? (string)meta.Venue : venue;
                            var allTtIds = meta != null ? (List<int>)meta.AllTimetableIds : (ttId.HasValue ? new List<int> { ttId.Value } : new List<int>());
                            if (meta != null && (string.IsNullOrEmpty(timeSlot) || timeSlot == "Regular Class"))
                            {
                                timeSlot = (string)meta.Time;
                            }

                            return new
                            {
                                Date = g.Key.class_date,
                                TimetableId = ttId,
                                AllTimetableIds = allTtIds,
                                WeekNo = g.Key.week_no,
                                TimeSlot = timeSlot,
                                DayName = dayName,
                                SlotType = sType,
                                SlotLabel = sLabel,
                                DisplayName = dName,
                                Venue = vName,
                                PresentCount = g.Count(x => x.status == "Present"),
                                AbsentCount = g.Count(x => x.status == "Absent"),
                                TotalCount = g.Count(),
                                PictureProof = g.Select(x => x.picture_proof).FirstOrDefault(p => !string.IsNullOrEmpty(p))
                            };
                        }).ToList();

                    // Consolidate marked classes by Date and normalized TimeSlot so combined sections don't produce multiple marked slots
                    var markedClasses = rawMarkedClasses
                        .GroupBy(c => $"{c.Date:yyyy-MM-dd}|{(c.TimeSlot ?? "").Trim().ToLowerInvariant()}")
                        .Select(grp =>
                        {
                            var first = grp.First();
                            var combinedIds = grp.SelectMany(x => (List<int>)x.AllTimetableIds)
                                                 .Concat(grp.Where(x => x.TimetableId.HasValue).Select(x => x.TimetableId.Value))
                                                 .Distinct()
                                                 .ToList();
                            return new
                            {
                                Date = first.Date,
                                TimetableId = first.TimetableId,
                                AllTimetableIds = combinedIds,
                                WeekNo = first.WeekNo,
                                TimeSlot = first.TimeSlot,
                                DayName = first.DayName,
                                SlotType = first.SlotType,
                                SlotLabel = first.SlotLabel,
                                DisplayName = first.DisplayName,
                                Venue = first.Venue,
                                PresentCount = grp.Sum(x => x.PresentCount),
                                AbsentCount = grp.Sum(x => x.AbsentCount),
                                TotalCount = grp.Sum(x => x.TotalCount),
                                PictureProof = grp.Select(x => x.PictureProof).FirstOrDefault(p => !string.IsNullOrEmpty(p))
                            };
                        })
                        .ToList();

                    // 3. Compute current week (1..16)
                    int currentWeek = ((DateTime.Today - semStartDate.Date).Days / 7) + 1;
                    if (currentWeek < 1) currentWeek = 1;
                    if (currentWeek > 16) currentWeek = 16;

                    // 4. Generate the 16 structured semester weeks
                    var weeksList = new List<object>();
                    for (int w = 1; w <= 16; w++)
                    {
                        DateTime wStart = semStartDate.Date.AddDays((w - 1) * 7);
                        DateTime wEnd = wStart.AddDays(6);

                        // Find all classes marked in this week
                        var weekClasses = markedClasses.Where(c =>
                            (c.WeekNo != null && c.WeekNo == w) ||
                            (c.WeekNo == null && c.Date >= wStart && c.Date <= wEnd)
                        ).ToList();

                        var weekSlotItems = new List<dynamic>();

                        // 1. Add all held/marked classes
                        foreach (var c in weekClasses)
                        {
                            weekSlotItems.Add(new
                            {
                                date = c.Date.ToString("yyyy-MM-dd"),
                                time = c.TimeSlot,
                                time_slot = c.TimeSlot,
                                day = c.DayName,
                                timetable_id = c.TimetableId,
                                all_timetable_ids = c.AllTimetableIds,
                                slot_type = c.SlotType,
                                slot_label = c.SlotLabel,
                                display_name = c.DisplayName,
                                venue = c.Venue,
                                is_marked = true,
                                present_count = c.PresentCount,
                                absent_count = c.AbsentCount,
                                total_count = c.TotalCount,
                                picture_proof = c.PictureProof
                            });
                        }

                        // 2. Also add any scheduled timetable slots for this section in week w that have not been marked yet
                        foreach (var sMeta in distinctSlotsList)
                        {
                            string sDay = (string)sMeta.Day;
                            int sTtId = (int)sMeta.TimetableId;
                            var allIds = (List<int>)sMeta.AllTimetableIds;
                            string sTime = (string)sMeta.Time;

                            DateTime? slotDate = null;
                            for (int dayOffset = 0; dayOffset < 7; dayOffset++)
                            {
                                DateTime d = wStart.AddDays(dayOffset);
                                if (d.ToString("dddd", System.Globalization.CultureInfo.InvariantCulture).Equals(sDay, StringComparison.OrdinalIgnoreCase))
                                {
                                    slotDate = d;
                                    break;
                                }
                            }

                            if (slotDate.HasValue)
                            {
                                string dateStr = slotDate.Value.ToString("yyyy-MM-dd");
                                bool alreadyIncluded = weekSlotItems.Any(item =>
                                {
                                    string iDate = (string)item.date;
                                    if (iDate != dateStr) return false;

                                    int? iTtId = (int?)item.timetable_id;
                                    if (iTtId.HasValue && allIds.Contains(iTtId.Value)) return true;

                                    string iTime = ((string)item.time_slot ?? (string)item.time ?? "").Trim();
                                    if (!string.IsNullOrEmpty(iTime) && !string.IsNullOrEmpty(sTime) &&
                                        iTime.Replace(" ", "").Equals(sTime.Replace(" ", ""), StringComparison.OrdinalIgnoreCase))
                                    {
                                        return true;
                                    }

                                    return false;
                                });

                                if (!alreadyIncluded)
                                {
                                    weekSlotItems.Add(new
                                    {
                                        date = dateStr,
                                        time = sTime,
                                        time_slot = sTime,
                                        day = sDay,
                                        timetable_id = (int?)sTtId,
                                        all_timetable_ids = allIds,
                                        slot_type = (string)sMeta.SlotType,
                                        slot_label = (string)sMeta.SlotLabel,
                                        display_name = (string)sMeta.DisplayName,
                                        venue = (string)sMeta.Venue,
                                        is_marked = false,
                                        present_count = 0,
                                        absent_count = 0,
                                        total_count = 0,
                                        picture_proof = (string)null
                                    });
                                }
                            }
                        }

                        // Order slots chronologically
                        weekSlotItems = weekSlotItems.OrderBy(s => (string)s.date).ThenBy(s => ParseTimeMinutes((string)s.time_slot)).ToList();

                        weeksList.Add(new
                        {
                            week_no = w,
                            label = $"Week {w}",
                            date_range = $"{wStart:MMM dd} - {wEnd:MMM dd}",
                            start_date = wStart.ToString("yyyy-MM-dd"),
                            end_date = wEnd.ToString("yyyy-MM-dd"),
                            is_current = (w == currentWeek),
                            classes_held = weekClasses.Count,
                            slots = weekSlotItems
                        });
                    }

                    return Ok(new
                    {
                        sec_id = idList[0],
                        semester_start_date = semStartDate.ToString("yyyy-MM-dd"),
                        current_week = currentWeek,
                        total_semester_weeks = 16,
                        total_classes_held = markedClasses.Count,
                        weeks = weeksList
                    });
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }

        [HttpPost]
        [Route("api/attendance/update")]
        public IHttpActionResult UpdateAttendance([FromBody] JObject data)
        {
            if (data == null)
                return BadRequest("Invalid data");

            var changes = data["Changes"] as JArray;
            if (changes == null || changes.Count == 0)
                return BadRequest("Invalid data");

            try
            {
                using (var db = new AppDbContext())
                {
                    var affectedList = new List<Tuple<int, DateTime, int?>>();

                    foreach (var change in changes)
                    {
                        int attId = Convert.ToInt32(change["AttId"]);
                        string status = change["Status"]?.ToString() ?? change["NewStatus"]?.ToString() ?? "";

                        var att = db.Attendances.FirstOrDefault(a => a.att_id == attId);
                        if (att != null)
                        {
                            var enrollment = db.Enrollments.FirstOrDefault(e => e.Eid == att.Eid);
                            if (enrollment != null && enrollment.sec_id.HasValue)
                            {
                                int sId = enrollment.sec_id.Value;
                                DateTime aDt = att.att_date;
                                int? oBid = att.Bid;

                                // 7-Day Attendance Locking Rule
                                int daysDiff = (DateTime.Today - aDt.Date).Days;
                                if (daysDiff > 7)
                                {
                                    return BadRequest($"Attendance record ID {attId} is older than 7 days and is permanently LOCKED.");
                                }
                                if (daysDiff < 0)
                                {
                                    return BadRequest("Attendance cannot be updated for future dates.");
                                }

                                affectedList.Add(Tuple.Create(sId, aDt, oBid));
                            }

                            att.status = status;
                        }
                    }

                    db.SaveChanges();

                    int? lastNewBid = null;
                    string lastHash = null;
                    int? lastPrevBid = null;

                    // Update Attendance_Block for affected sections
                    foreach (var aff in affectedList.Distinct())
                    {
                        int secId = aff.Item1;
                        DateTime attDate = aff.Item2;
                        int? previousBid = aff.Item3;

                        var recordsList = (from a in db.Attendances
                                           join e in db.Enrollments on a.Eid equals e.Eid
                                           where e.sec_id == secId && a.att_date == attDate.Date
                                           orderby e.sid ascending
                                           select new { e.sid, a.status }).ToList()
                                           .Select(r => $"{r.sid}:{r.status}").ToList();

                        string canonical = $"SecId:{secId}|Date:{attDate:yyyy-MM-dd}|Records:{string.Join(";", recordsList)}";
                        string hashData = ComputeSha256Hash(canonical);

                        var block = new Attendance_Block
                        {
                            hash_data = hashData,
                            PreviousBid = previousBid
                        };
                        db.Attendance_Blocks.Add(block);
                        db.SaveChanges();

                        int newBid = block.Bid;

                        var toUpdate = (from a in db.Attendances
                                        join e in db.Enrollments on a.Eid equals e.Eid
                                        where e.sec_id == secId && a.att_date == attDate.Date
                                        select a).ToList();

                        foreach (var a in toUpdate)
                        {
                            a.Bid = newBid;
                        }
                        db.SaveChanges();

                        lastNewBid = newBid;
                        lastHash = hashData;
                        lastPrevBid = previousBid;
                    }

                    return Ok(new
                    {
                        message = "Attendance updated successfully",
                        bid = lastNewBid,
                        hash_data = lastHash,
                        previous_bid = lastPrevBid
                    });
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }

        [HttpPost]
        [Route("api/attendance/proof")]
        public async Task<IHttpActionResult> UploadAttendanceProof()
        {
            try
            {
                if (!Request.Content.IsMimeMultipartContent())
                    return BadRequest("Multipart content required");

                var provider = new MultipartMemoryStreamProvider();
                await Request.Content.ReadAsMultipartAsync(provider);

                string secId       = null;
                string tid         = null;
                string date        = null;
                string rawTtId     = null;
                var uploadedFiles  = new List<Tuple<byte[], string, string>>();

                foreach (var part in provider.Contents)
                {
                    var disposition = part.Headers.ContentDisposition;
                    string fieldName = disposition?.Name?.Trim('"');
                    if (fieldName == "proof" || (!string.IsNullOrEmpty(disposition?.FileName)))
                    {
                        byte[] bytes = await part.ReadAsByteArrayAsync();
                        if (bytes != null && bytes.Length > 0)
                        {
                            string fName = disposition?.FileName?.Trim('"') ?? $"proof_{DateTime.Now.Ticks}.jpg";
                            string mime = part.Headers.ContentType != null ? part.Headers.ContentType.MediaType : "image/jpeg";
                            uploadedFiles.Add(Tuple.Create(bytes, fName, mime));
                        }
                    }
                    else if (fieldName == "secId")       secId    = await part.ReadAsStringAsync();
                    else if (fieldName == "tid")         tid      = await part.ReadAsStringAsync();
                    else if (fieldName == "date")        date     = await part.ReadAsStringAsync();
                    else if (fieldName == "timetableId") rawTtId  = await part.ReadAsStringAsync();
                }

                if (uploadedFiles.Count == 0)
                    return BadRequest("No image files provided");

                var secIdList = (secId ?? "")
                    .Split(new[] { ',', ';', ' ' }, StringSplitOptions.RemoveEmptyEntries)
                    .Select(s => int.TryParse(s.Trim(), out int val) ? val : 0)
                    .Where(v => v > 0)
                    .Distinct()
                    .ToList();
                int? primarySecId = secIdList.Count > 0 ? (int?)secIdList[0] : null;

                int? parsedTid = null;
                if (!string.IsNullOrWhiteSpace(tid) && int.TryParse(tid.Trim(), out int tVal))
                {
                    parsedTid = tVal;
                }

                int? parsedTtId = null;
                if (!string.IsNullOrWhiteSpace(rawTtId) && int.TryParse(rawTtId.Trim(), out int ttVal))
                {
                    parsedTtId = ttVal;
                }

                DateTime? parsedDate = null;
                if (!string.IsNullOrWhiteSpace(date) && DateTime.TryParse(date.Trim(), out DateTime dVal))
                {
                    parsedDate = dVal.Date;
                }

                string saveDir = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "picture_proof");
                if (!Directory.Exists(saveDir)) Directory.CreateDirectory(saveDir);

                string rootDir = "D:\\Fyp_Project\\picture_proof";
                try { if (!Directory.Exists(rootDir)) Directory.CreateDirectory(rootDir); } catch { }

                var savedFileNames = new List<string>();
                var savedPaths = new List<string>();

                using (var db = new AppDbContext())
                {
                    int picIndex = 1;
                    foreach (var file in uploadedFiles)
                    {
                        byte[] imageBytes = file.Item1;
                        string fileName = file.Item2;
                        string mimeType = file.Item3;

                        string ext = Path.GetExtension(fileName);
                        if (string.IsNullOrEmpty(ext)) ext = ".jpg";
                        string safeDateStr = parsedDate.HasValue ? parsedDate.Value.ToString("yyyyMMdd") : DateTime.Today.ToString("yyyyMMdd");
                        string uniqueName = $"proof_sec{primarySecId}_tid{parsedTid}_{safeDateStr}_{DateTime.Now:HHmmss}_{picIndex}{ext}";
                        picIndex++;

                        string fullPath = Path.Combine(saveDir, uniqueName);
                        File.WriteAllBytes(fullPath, imageBytes);

                        try
                        {
                            string rootPath = Path.Combine(rootDir, uniqueName);
                            File.WriteAllBytes(rootPath, imageBytes);
                        }
                        catch { }

                        string dbRelativePath = Path.Combine("picture_proof", uniqueName);
                        savedFileNames.Add(uniqueName);
                        savedPaths.Add(dbRelativePath);

                        var proof = new AttendanceProof
                        {
                            sec_id = primarySecId,
                            Tid = parsedTid,
                            att_date = parsedDate.HasValue ? parsedDate.Value : DateTime.Today,
                            file_path = dbRelativePath,
                            file_name = uniqueName,
                            mime_type = mimeType,
                            uploaded_at = DateTime.Now
                        };
                        db.AttendanceProofs.Add(proof);
                    }

                    db.SaveChanges();

                    // Update Attendance table picture_proof column with joined paths
                    if (secIdList.Count > 0 && parsedDate.HasValue && savedPaths.Count > 0)
                    {
                        string combinedPaths = string.Join(";", savedPaths);

                        var attToUpdate = (from a in db.Attendances
                                           join e in db.Enrollments on a.Eid equals e.Eid
                                           where e.sec_id.HasValue && secIdList.Contains(e.sec_id.Value)
                                              && a.att_date == parsedDate.Value
                                              && (parsedTtId == null || a.timetable_id == parsedTtId)
                                           select a).ToList();

                        foreach (var a in attToUpdate)
                        {
                            a.picture_proof = combinedPaths;
                        }
                        db.SaveChanges();
                    }
                }

                return Ok(new
                {
                    message = $"{savedPaths.Count} proof photo(s) uploaded successfully.",
                    count = savedPaths.Count,
                    fileNames = savedFileNames,
                    filePaths = savedPaths,
                    filePath = savedPaths.FirstOrDefault()
                });
            }
            catch (Exception ex)
            {
                try { File.AppendAllText("D:\\Fyp_Project\\AdminErrorLog.txt", $"{DateTime.Now}: UploadProof ERROR: {ex.Message}\n{ex.StackTrace}" + Environment.NewLine); } catch { }
                return InternalServerError(ex);
            }
        }

        [HttpGet]
        [Route("api/attendance/proof/get")]
        public IHttpActionResult GetAttendanceProof(int secId, string date)
        {
            try
            {
                if (!DateTime.TryParse(date, out DateTime dt))
                    return BadRequest("Invalid date format");

                using (var db = new AppDbContext())
                {
                    var list = db.AttendanceProofs
                                 .Where(p => p.sec_id == secId && p.att_date == dt.Date)
                                 .OrderBy(p => p.proof_id)
                                 .Select(p => p.file_path)
                                 .ToList();

                    if (list.Count == 0)
                    {
                        var picProof = (from a in db.Attendances
                                        join e in db.Enrollments on a.Eid equals e.Eid
                                        where e.sec_id == secId && a.att_date == dt.Date && a.picture_proof != null
                                        select a.picture_proof).FirstOrDefault();

                        if (!string.IsNullOrEmpty(picProof))
                        {
                            var parts = picProof.Split(new[] { ';', ',' }, StringSplitOptions.RemoveEmptyEntries);
                            foreach (var p in parts) list.Add(p.Trim());
                        }
                    }

                    return Ok(new
                    {
                        filePaths = list,
                        filePath = list.FirstOrDefault()
                    });
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }

        [HttpGet]
        [Route("api/attendance/export/section")]
        public IHttpActionResult ExportSectionAttendanceReport(string secId, string courseName = "Course", string sectionName = "Section")
        {
            try
            {
                if (string.IsNullOrWhiteSpace(secId)) return BadRequest("Section ID is required");

                var idList = secId.Split(new[] { ',', ';', ' ' }, StringSplitOptions.RemoveEmptyEntries)
                                  .Select(s => int.TryParse(s.Trim(), out int val) ? val : 0)
                                  .Where(v => v > 0)
                                  .Distinct()
                                  .ToList();
                if (idList.Count == 0) return BadRequest("Invalid section ID");

                using (var db = new AppDbContext())
                {
                    var reportData = (from e in db.Enrollments
                                      where e.sec_id.HasValue && idList.Contains(e.sec_id.Value)
                                      join st in db.Students on e.sid equals st.sid
                                      join s in db.Sections on e.sec_id equals s.sec_id
                                      join a in db.Attendances on e.Eid equals a.Eid into gA
                                      from a in gA.DefaultIfEmpty()
                                      group a by new { st.sid, st.Name, s.sec_name } into g
                                      orderby g.Key.sec_name, g.Key.sid
                                      select new
                                      {
                                          g.Key.sid,
                                          g.Key.Name,
                                          g.Key.sec_name,
                                          TotalClasses = g.Count(x => x != null),
                                          PresentCount = g.Count(x => x != null && x.status == "Present"),
                                          AbsentCount = g.Count(x => x != null && x.status == "Absent")
                                      }).ToList();

                    var sb = new StringBuilder();
                    sb.Append("\uFEFF");
                    sb.AppendLine("Barani Institute of Information Technology (BIIT)");
                    sb.AppendLine("Course Attendance Report");
                    sb.AppendLine($"Course:,\"{courseName}\"");
                    sb.AppendLine($"Section:,\"{sectionName}\"");
                    sb.AppendLine($"Generated Date:,\"{DateTime.Now:dd-MMM-yyyy HH:mm}\"");
                    sb.AppendLine();
                    sb.AppendLine("Sr #,Registration No,Student Name,Section,Total Classes Held,Classes Attended (Present),Classes Absent,Attendance Percentage,Eligibility Status");

                    int sr = 1;
                    int totalStudents = reportData.Count;
                    int eligibleCount = 0;
                    int shortCount = 0;

                    foreach (var r in reportData)
                    {
                        double pct = r.TotalClasses > 0 ? Math.Round((double)r.PresentCount / r.TotalClasses * 100, 1) : 0.0;
                        string eligibility = pct >= 75.0 ? "Eligible" : "Short Attendance (<75%)";

                        if (pct >= 75.0) eligibleCount++;
                        else shortCount++;

                        sb.AppendLine($"{sr},\"{r.sid}\",\"{r.Name}\",\"{r.sec_name}\",{r.TotalClasses},{r.PresentCount},{r.AbsentCount},{pct}%,\"{eligibility}\"");
                        sr++;
                    }

                    sb.AppendLine();
                    sb.AppendLine($"Total Students:,{totalStudents}");
                    sb.AppendLine($"Eligible Students (>=75%):,{eligibleCount}");
                    sb.AppendLine($"Short Attendance Students (<75%):,{shortCount}");

                    string csvContent = sb.ToString();

                    string reportsDir = "D:\\Fyp_Project\\Reports";
                    if (!Directory.Exists(reportsDir)) Directory.CreateDirectory(reportsDir);

                    string cleanSec = Regex.Replace(sectionName ?? "Section", @"[^a-zA-Z0-9_\-]", "_");
                    string fileName = $"Attendance_{cleanSec}_{DateTime.Now:yyyyMMdd_HHmmss}.csv";
                    string fullPath = Path.Combine(reportsDir, fileName);
                    File.WriteAllText(fullPath, csvContent, Encoding.UTF8);

                    return Ok(new
                    {
                        success = true,
                        fileName = fileName,
                        filePath = fullPath,
                        csvContent = csvContent,
                        totalStudents = totalStudents,
                        eligibleCount = eligibleCount,
                        shortCount = shortCount
                    });
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }

        [HttpGet]
        [Route("api/attendance/export/student")]
        public IHttpActionResult ExportStudentAttendanceReport(string sid, string secId = null, string courseName = "Course")
        {
            try
            {
                if (string.IsNullOrWhiteSpace(sid)) return BadRequest("Student ID is required");

                var idList = string.IsNullOrWhiteSpace(secId)
                    ? new List<int>()
                    : secId.Split(new[] { ',', ';', ' ' }, StringSplitOptions.RemoveEmptyEntries)
                           .Select(s => int.TryParse(s.Trim(), out int val) ? val : 0)
                           .Where(v => v > 0)
                           .Distinct()
                           .ToList();

                using (var db = new AppDbContext())
                {
                    // 1. Get student & course details
                    var stQuery = from e in db.Enrollments
                                  where e.sid == sid
                                  join st in db.Students on e.sid equals st.sid
                                  join s in db.Sections on e.sec_id equals s.sec_id
                                  join c in db.Courses on s.course_id equals c.course_id
                                  where (idList.Count == 0 || (e.sec_id.HasValue && idList.Contains(e.sec_id.Value)))
                                  select new
                                  {
                                      st.sid,
                                      st.Name,
                                      s.sec_name,
                                      c.course_name
                                  };

                    var studentDetail = stQuery.FirstOrDefault();
                    string studentName = studentDetail?.Name ?? "";
                    string sectionName = studentDetail?.sec_name ?? "";
                    string resolvedCourse = studentDetail?.course_name ?? courseName;

                    // 2. Get attendance records for this student
                    var attQuery = from a in db.Attendances
                                   join e in db.Enrollments on a.Eid equals e.Eid
                                   where e.sid == sid && (idList.Count == 0 || (e.sec_id.HasValue && idList.Contains(e.sec_id.Value)))
                                   join tt in db.TimeTables on a.timetable_id equals tt.timetable_id into gTt
                                   from tt in gTt.DefaultIfEmpty()
                                   orderby a.att_date ascending, a.timetable_id ascending
                                   select new
                                   {
                                       a.att_id,
                                       a.att_date,
                                       a.status,
                                       a.week_no,
                                       Time = tt != null ? tt.Time : null,
                                       Day = tt != null ? tt.Day : null,
                                       e.sec_id
                                   };

                    var rawAttRecords = attQuery.ToList();
                    var timetables = db.TimeTables.Where(t => t.sec_id.HasValue).ToList();

                    var records = new List<dynamic>();
                    foreach (var r in rawAttRecords)
                    {
                        int wNo = r.week_no.HasValue
                            ? r.week_no.Value
                            : (int)Math.Floor((r.att_date - new DateTime(2026, 9, 2)).TotalDays / 7.0) + 1;

                        string dayName = r.Day ?? r.att_date.ToString("dddd");
                        string timeSlot = r.Time;
                        if (string.IsNullOrEmpty(timeSlot) && r.sec_id.HasValue)
                        {
                            var matchTt = timetables.FirstOrDefault(t => t.sec_id == r.sec_id && string.Equals(t.Day, dayName, StringComparison.OrdinalIgnoreCase));
                            timeSlot = matchTt != null ? matchTt.Time : "3:00 - 4:00";
                        }

                        records.Add(new
                        {
                            Date = r.att_date,
                            Status = r.status,
                            WeekNo = wNo,
                            TimeSlot = timeSlot ?? "3:00 - 4:00",
                            Day = dayName
                        });
                    }

                    int total = records.Count;
                    int present = records.Count(r => r.Status == "Present");
                    int absent = total - present;
                    double pct = total > 0 ? Math.Round((double)present / total * 100, 1) : 0.0;
                    string eligibility = pct >= 75.0 ? "Eligible" : "Short Attendance (<75%)";

                    var sb = new StringBuilder();
                    sb.Append("\uFEFF");
                    sb.AppendLine("Barani Institute of Information Technology (BIIT)");
                    sb.AppendLine("Student Attendance Detail Report");
                    sb.AppendLine($"Student Name:,\"{studentName}\"");
                    sb.AppendLine($"Registration No:,\"{sid}\"");
                    sb.AppendLine($"Section:,\"{sectionName}\"");
                    sb.AppendLine($"Course:,\"{resolvedCourse}\"");
                    sb.AppendLine($"Total Classes Held:,{total}");
                    sb.AppendLine($"Classes Attended (Present):,{present}");
                    sb.AppendLine($"Classes Absent:,{absent}");
                    sb.AppendLine($"Overall Attendance Percentage:,{pct}%");
                    sb.AppendLine($"Eligibility Status:,\"{eligibility}\"");
                    sb.AppendLine($"Generated Date:,\"{DateTime.Now:dd-MMM-yyyy HH:mm}\"");
                    sb.AppendLine();
                    sb.AppendLine("Sr #,Week,Lecture in Week,Date,Day,Time Slot,Attendance Status");

                    var byWeek = records.GroupBy(r => (int)r.WeekNo);
                    int sr = 1;
                    foreach (var wGroup in byWeek.OrderBy(g => g.Key))
                    {
                        int lecInWeek = 1;
                        foreach (var r in wGroup.OrderBy(x => (DateTime)x.Date))
                        {
                            DateTime dt = (DateTime)r.Date;
                            sb.AppendLine($"{sr},Week {r.WeekNo},Lecture {lecInWeek},\"{dt:dd-MMM-yyyy}\",\"{r.Day}\",\"{r.TimeSlot}\",\"{r.Status}\"");
                            lecInWeek++;
                            sr++;
                        }
                    }

                    string csvContent = sb.ToString();

                    string reportsDir = "D:\\Fyp_Project\\Reports";
                    if (!Directory.Exists(reportsDir)) Directory.CreateDirectory(reportsDir);

                    string cleanSid = Regex.Replace(sid ?? "Student", @"[^a-zA-Z0-9_\-]", "_");
                    string fileName = $"Attendance_Student_{cleanSid}_{DateTime.Now:yyyyMMdd_HHmmss}.csv";
                    string fullPath = Path.Combine(reportsDir, fileName);
                    File.WriteAllText(fullPath, csvContent, Encoding.UTF8);

                    return Ok(new
                    {
                        success = true,
                        fileName = fileName,
                        filePath = fullPath,
                        csvContent = csvContent,
                        studentName = studentName,
                        rollNo = sid,
                        percentage = pct,
                        totalClasses = total,
                        attendedClasses = present,
                        absentClasses = absent,
                        eligibility = eligibility
                    });
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }

        [HttpGet]
        [Route("api/attendance/proof/file/{*fileName}")]
        public HttpResponseMessage GetProofFile(string fileName)
        {
            try
            {
                if (string.IsNullOrEmpty(fileName))
                    return Request.CreateResponse(HttpStatusCode.BadRequest);

                string cleanPath = fileName.Replace('/', '\\');
                string baseDir = AppDomain.CurrentDomain.BaseDirectory;
                string fullPath = Path.Combine(baseDir, cleanPath);
                if (!File.Exists(fullPath))
                {
                    fullPath = Path.Combine("D:\\Fyp_Project", cleanPath);
                }
                if (!File.Exists(fullPath))
                {
                    return Request.CreateResponse(HttpStatusCode.NotFound);
                }
                byte[] bytes = File.ReadAllBytes(fullPath);
                HttpResponseMessage response = new HttpResponseMessage(HttpStatusCode.OK);
                response.Content = new ByteArrayContent(bytes);
                response.Content.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue("image/jpeg");
                return response;
            }
            catch
            {
                return Request.CreateResponse(HttpStatusCode.InternalServerError);
            }
        }

        [HttpGet]
        [Route("api/attendance/blockchain/ledger")]
        public IHttpActionResult GetBlockchainLedger()
        {
            var chainRes = BlockchainClient.GetChain();
            if (chainRes == null)
            {
                return Ok(new
                {
                    online = false,
                    message = "Blockchain Node (port 5001) is not running. Start blockchain-node.js to view distributed blocks.",
                    chain = new object[0]
                });
            }

            chainRes["online"] = true;
            return Ok(chainRes);
        }

        [HttpGet]
        [Route("api/attendance/blockchain/verify")]
        public IHttpActionResult VerifyBlockchain()
        {
            var verifyRes = BlockchainClient.VerifyChain();
            if (verifyRes == null)
            {
                return Ok(new
                {
                    online = false,
                    valid = false,
                    reason = "Blockchain Node (port 5001) is not running."
                });
            }

            verifyRes["online"] = true;
            return Ok(verifyRes);
        }
    }
}
