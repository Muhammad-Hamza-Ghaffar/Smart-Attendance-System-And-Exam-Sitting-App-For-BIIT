using Newtonsoft.Json.Linq;
using SmartAttendance_API.Models;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Web.Http;
using System.Web.Http.Cors;

namespace SmartAttendance_API.Controllers
{
    [EnableCors(origins: "*", headers: "*", methods: "*")]
    public class TeacherController : ApiController
    {
        private static string GetSlotCategory(string venue, string slotType = null)
        {
            string v = (venue ?? "").Trim().ToLowerInvariant();
            string st = (slotType ?? "").Trim().ToLowerInvariant();

            if (st.Contains("online") || v.Contains("online"))
                return "online";

            if (st.Contains("lab") || v.Contains("lab"))
                return "lab";

            return "lt";
        }

        [HttpGet]
        [Route("api/teacher/{id}/timetable")]
        public IHttpActionResult GetTimetable(int id, string day = null)
        {
            try
            {
                using (var db = new AppDbContext())
                {
                    var teacherLookup = db.Teachers.ToDictionary(tr => tr.Tid, tr => tr);
                    bool isJuniorLecturerUser = teacherLookup.ContainsKey(id) &&
                        !string.IsNullOrWhiteSpace(teacherLookup[id].Designation) &&
                        teacherLookup[id].Designation.IndexOf("Junior", StringComparison.OrdinalIgnoreCase) >= 0;

                    var baseQuery = from t in db.TimeTables
                                    join s in db.Sections on t.sec_id equals s.sec_id
                                    join c in db.Courses on s.course_id equals c.course_id
                                    where (t.Tid != null && (t.Tid == id || t.Assistant_Tid == id))
                                       || (t.Tid == null && (s.Tid == id || s.Assistant_Tid == id))
                                    select new
                                    {
                                        t.timetable_id,
                                        c.course_name,
                                        s.sec_name,
                                        t.Time,
                                        t.Day,
                                        t.venue,
                                        s.sec_id,
                                        SlotTid = t.Tid,
                                        SlotAssistantTid = t.Assistant_Tid,
                                        SectionTid = s.Tid,
                                        SectionAssistantTid = s.Assistant_Tid
                                    };

                    if (!string.IsNullOrEmpty(day))
                    {
                        string lowerDay = day.Trim().ToLowerInvariant();
                        baseQuery = baseQuery.Where(x => x.Day.ToLower() == lowerDay);
                    }

                    var rawList = baseQuery.ToList();

                    var list = new List<TimetableItem>();

                    foreach (var item in rawList)
                    {
                        string slotCategory = GetSlotCategory(item.venue);

                        // Junior Lecturers are only in Labs (solo or combine), never in LT
                        if (isJuniorLecturerUser && slotCategory != "lab")
                        {
                            continue;
                        }

                        int? seniorTid = null;
                        int? juniorTid = null;

                        if (item.SlotTid.HasValue)
                        {
                            if (item.SlotAssistantTid.HasValue && item.SlotAssistantTid.Value != item.SlotTid.Value)
                            {
                                seniorTid = item.SlotTid.Value;
                                juniorTid = item.SlotAssistantTid.Value;
                            }
                            else
                            {
                                int mainTid = item.SlotTid.Value;
                                bool mainIsJunior = teacherLookup.ContainsKey(mainTid) &&
                                    !string.IsNullOrWhiteSpace(teacherLookup[mainTid].Designation) &&
                                    teacherLookup[mainTid].Designation.IndexOf("Junior", StringComparison.OrdinalIgnoreCase) >= 0;

                                if (mainIsJunior)
                                    juniorTid = mainTid;
                                else
                                    seniorTid = mainTid;
                            }
                        }
                        else
                        {
                            seniorTid = item.SectionTid;
                            juniorTid = slotCategory == "lab" ? item.SectionAssistantTid : null;
                        }

                        string seniorTeacher = seniorTid.HasValue && teacherLookup.ContainsKey(seniorTid.Value) ? teacherLookup[seniorTid.Value].Name : null;
                        string juniorTeacher = juniorTid.HasValue && teacherLookup.ContainsKey(juniorTid.Value) ? teacherLookup[juniorTid.Value].Name : null;

                        string teacherName;
                        if (!string.IsNullOrWhiteSpace(seniorTeacher) && !string.IsNullOrWhiteSpace(juniorTeacher))
                            teacherName = $"{seniorTeacher} & {juniorTeacher}";
                        else if (!string.IsNullOrWhiteSpace(seniorTeacher))
                            teacherName = seniorTeacher;
                        else if (!string.IsNullOrWhiteSpace(juniorTeacher))
                            teacherName = juniorTeacher;
                        else
                            teacherName = "Faculty Member";

                        bool isCombine = seniorTid.HasValue && juniorTid.HasValue && seniorTid.Value != juniorTid.Value && !string.IsNullOrWhiteSpace(seniorTeacher) && !string.IsNullOrWhiteSpace(juniorTeacher);
                        string coTeacherName = null;
                        string myRole = "Teacher";

                        if (isCombine)
                        {
                            if (id == juniorTid.Value)
                            {
                                if (slotCategory != "lab") continue;
                                myRole = "Junior Lecturer";
                                coTeacherName = seniorTeacher; // Always show Senior Teacher to Junior Lecturer
                            }
                            else if (id == seniorTid.Value)
                            {
                                myRole = "Senior Teacher";
                                coTeacherName = juniorTeacher; // Always show Junior Lecturer to Senior Teacher
                            }
                            else
                            {
                                myRole = "Junior Lecturer";
                                coTeacherName = seniorTeacher;
                            }
                        }
                        else
                        {
                            if (juniorTid.HasValue && id == juniorTid.Value)
                            {
                                if (slotCategory != "lab") continue;
                                myRole = "Junior Lecturer";
                            }
                            else
                            {
                                myRole = "Senior Teacher";
                            }
                        }

                        list.Add(new TimetableItem
                        {
                            Id = item.timetable_id,
                            Subject = item.course_name ?? "",
                            TeacherName = teacherName,
                            Section = item.sec_name ?? "",
                            Time = item.Time ?? "",
                            Day = item.Day ?? "",
                            Room = item.venue ?? "",
                            SecId = item.sec_id,
                            SecIds = item.sec_id.ToString(),
                            Active = true,
                            IsCombineTeachers = isCombine,
                            MainTeacher = seniorTeacher,
                            AssistantTeacher = juniorTeacher,
                            SeniorTeacher = seniorTeacher,
                            JuniorTeacher = juniorTeacher,
                            CoTeacherName = coTeacherName,
                            MyRole = myRole
                        });
                    }

                    // Merge combined lecture sections sharing the exact same Subject, Day, Time, and Room
                    var mergedList = new List<TimetableItem>();
                    var groups = list.GroupBy(x => $"{x.Subject?.Trim().ToLowerInvariant()}|{x.Day?.Trim().ToLowerInvariant()}|{x.Time?.Trim().ToLowerInvariant()}|{x.Room?.Trim().ToLowerInvariant()}");

                    foreach (var grp in groups)
                    {
                        var first = grp.First();
                        var allSections = grp.Select(g => g.Section).Where(s => !string.IsNullOrWhiteSpace(s)).Distinct().OrderBy(s => s).ToList();
                        var allSecIds = grp.Select(g => g.SecId).Distinct().ToList();

                        first.Section = string.Join(", ", allSections);
                        first.SecIds = string.Join(",", allSecIds);
                        mergedList.Add(first);
                    }

                    // Helper to parse start time in minutes (e.g. "8:30 - 9:30" -> 510, "3:00 - 4:00" -> 900)
                    int ParseTimeMinutes(string timeStr)
                    {
                        if (string.IsNullOrWhiteSpace(timeStr)) return 0;
                        var startPart = timeStr.Split(new[] { '-', 't', 'o' }, StringSplitOptions.RemoveEmptyEntries).FirstOrDefault()?.Trim() ?? "";
                        var hm = startPart.Split(new[] { ':' }, StringSplitOptions.RemoveEmptyEntries);
                        if (hm.Length == 2 && int.TryParse(hm[0], out int h) && int.TryParse(hm[1], out int m))
                        {
                            if (h >= 1 && h <= 7) h += 12; // 1:00 PM - 7:00 PM
                            return h * 60 + m;
                        }
                        return 0;
                    }

                    // Compute SlotType and SlotLabel (e.g. Lecture 1, Lecture 2, Lab) per day and section
                    var daySecGroups = mergedList.GroupBy(x => $"{x.Day?.Trim().ToLowerInvariant()}|{x.SecIds?.Trim().ToLowerInvariant()}");
                    foreach (var dGrp in daySecGroups)
                    {
                        var sorted = dGrp.OrderBy(x => ParseTimeMinutes(x.Time)).ToList();
                        int totalLec = sorted.Count(x => string.IsNullOrEmpty(x.Room) || x.Room.IndexOf("Lab", StringComparison.OrdinalIgnoreCase) < 0);
                        int totalLab = sorted.Count(x => !string.IsNullOrEmpty(x.Room) && x.Room.IndexOf("Lab", StringComparison.OrdinalIgnoreCase) >= 0);

                        int lecSeq = 1;
                        int labSeq = 1;

                        foreach (var itm in sorted)
                        {
                            string cat = GetSlotCategory(itm.Room);
                            if (cat == "online")
                            {
                                itm.SlotType = "Online";
                                itm.SlotLabel = "Online";
                            }
                            else if (cat == "lab")
                            {
                                itm.SlotType = "Lab";
                                itm.SlotLabel = totalLab > 1 ? $"Lab {labSeq}" : "Lab";
                                labSeq++;
                            }
                            else
                            {
                                itm.SlotType = "Lecture";
                                itm.SlotLabel = totalLec > 1 ? $"Lecture {lecSeq}" : "Lecture 1";
                                lecSeq++;
                            }
                        }
                    }

                    return Ok(mergedList);
                }
            }
            catch (Exception ex)
            {
                try { System.IO.File.AppendAllText("D:\\Fyp_Project\\AdminErrorLog.txt", $"{DateTime.Now}: GetTimetable ERROR: {ex.Message}\nStackTrace: {ex.StackTrace}" + Environment.NewLine); } catch { }
                return InternalServerError(ex);
            }
        }

        [HttpGet]
        [Route("api/teacher/section/{secId}/students")]
        public IHttpActionResult GetStudentsInSection(string secId)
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
                    var students = (from e in db.Enrollments
                                    where e.sec_id.HasValue && idList.Contains(e.sec_id.Value)
                                    join st in db.Students on e.sid equals st.sid
                                    join s in db.Sections on e.sec_id equals s.sec_id
                                    orderby s.sec_name, st.sid
                                    select new
                                    {
                                        StudentId = st.sid,
                                        Name = st.Name,
                                        Eid = e.Eid,
                                        Section = s.sec_name
                                    }).Distinct().ToList();

                    return Ok(students);
                }
            }
            catch (Exception ex)
            {
                try { System.IO.File.AppendAllText("D:\\Fyp_Project\\AdminErrorLog.txt", $"{DateTime.Now}: GetStudentsInSection ERROR: {ex.Message}\nStackTrace: {ex.StackTrace}" + Environment.NewLine); } catch { }
                return InternalServerError(ex);
            }
        }

        [HttpGet]
        [Route("api/teacher/{id}/missed")]
        public IHttpActionResult GetMissedClasses(int id)
        {
            try
            {
                var list = new List<object>();
                using (var db = new AppDbContext())
                {
                    // 1. Cancelled Classes
                    var cancelledList = db.CancelledClasses
                                          .Where(cc => cc.Tid == id)
                                          .OrderByDescending(cc => cc.cancel_date)
                                          .ToList();

                    var secIds = cancelledList.Where(c => c.sec_id.HasValue).Select(c => c.sec_id.Value).Distinct().ToList();
                    var sections = db.Sections.Where(s => secIds.Contains(s.sec_id)).ToDictionary(s => s.sec_id, s => s.sec_name);
                    var timetables = db.TimeTables.Where(t => t.sec_id.HasValue && secIds.Contains(t.sec_id.Value)).ToList();
                    var reschedules = db.RescheduleRequests.Where(r => r.tid == id).ToList();

                    foreach (var cc in cancelledList)
                    {
                        string secName = cc.sec_id.HasValue && sections.ContainsKey(cc.sec_id.Value) ? sections[cc.sec_id.Value] : "Unknown Section";
                        string dayOfWeek = cc.cancel_date.ToString("dddd");

                        var slot = timetables.FirstOrDefault(t => t.sec_id == cc.sec_id && string.Equals(t.Day, dayOfWeek, StringComparison.OrdinalIgnoreCase));
                        var rr = reschedules.FirstOrDefault(r => r.sec_id == cc.sec_id && r.original_date.HasValue && r.original_date.Value.Date == cc.cancel_date.Date);

                        string slotType = rr != null && !string.IsNullOrEmpty(rr.slot_type) 
                            ? rr.slot_type 
                            : (((cc.subject ?? "").IndexOf("Lab", StringComparison.OrdinalIgnoreCase) >= 0 || (slot != null && (slot.venue ?? "").IndexOf("Lab", StringComparison.OrdinalIgnoreCase) >= 0)) ? "Lab" : "LT");

                        list.Add(new
                        {
                            Id = (object)cc.id,
                            SecId = cc.sec_id,
                            Section = secName,
                            Subject = cc.subject ?? "Unknown Subject",
                            Time = slot != null ? (slot.Time ?? "N/A") : "N/A",
                            Day = slot != null ? (slot.Day ?? "") : "",
                            Room = slot != null ? (slot.venue ?? "N/A") : "N/A",
                            Date = cc.cancel_date,
                            Status = "Cancelled Class",
                            Type = "Cancelled",
                            Reason = cc.reason ?? "",
                            RescheduleId = rr != null ? (int?)rr.reschedule_id : null,
                            RescheduleStatus = rr != null && !string.IsNullOrEmpty(rr.status) ? rr.status : "Pending Admin",
                            RescheduledDate = rr != null && rr.rescheduled_date.HasValue ? rr.rescheduled_date.Value.ToString("yyyy-MM-dd") : null,
                            RescheduledTime = rr != null ? rr.time_slot : null,
                            RescheduledVenue = rr != null ? rr.venue : null,
                            AdminNote = rr != null ? rr.admin_note : null,
                            SlotType = slotType
                        });
                    }

                    // 2. Missed Attendance Classes (Past 14 days where class was scheduled, but not cancelled and not marked)
                    var teacherSlots = (from s in db.Sections
                                        join c in db.Courses on s.course_id equals c.course_id
                                        join tt in db.TimeTables on s.sec_id equals tt.sec_id
                                        where (tt.Tid == id || (tt.Tid == null && s.Tid == id) || s.Tid == id || s.Assistant_Tid == id)
                                        select new
                                        {
                                            tt.timetable_id,
                                            s.sec_id,
                                            s.sec_name,
                                            c.course_name,
                                            tt.Time,
                                            tt.Day,
                                            tt.venue,
                                            SlotTid = tt.Tid,
                                            SecTid = s.Tid
                                        }).ToList();

                    // Filter slots belonging to this teacher
                    var mySlots = teacherSlots.Where(x => x.SlotTid == id || (x.SlotTid == null && x.SecTid == id)).ToList();

                    for (int d = 1; d <= 14; d++)
                    {
                        DateTime pastDate = DateTime.Today.AddDays(-d);
                        string dayName = pastDate.ToString("dddd");

                        var matchingSlots = mySlots.Where(s => string.Equals(s.Day?.Trim(), dayName, StringComparison.OrdinalIgnoreCase)).ToList();

                        foreach (var ms in matchingSlots)
                        {
                            int secId = ms.sec_id;

                            // Check if cancelled
                            bool isCancelled = db.CancelledClasses.Any(cc => cc.sec_id == secId && cc.cancel_date == pastDate.Date);
                            if (isCancelled) continue;

                            // Check if attendance marked
                            bool isMarked = (from a in db.Attendances
                                             join e in db.Enrollments on a.Eid equals e.Eid
                                             where e.sec_id == secId 
                                                && a.att_date == pastDate.Date 
                                                && (a.timetable_id == ms.timetable_id || a.timetable_id == null)
                                             select a.att_id).Any();

                            if (!isMarked)
                            {
                                list.Add(new
                                {
                                    Id = (object)ms.timetable_id,
                                    SecId = (object)ms.sec_id,
                                    Section = ms.sec_name ?? "",
                                    Subject = ms.course_name ?? "",
                                    Time = ms.Time ?? "N/A",
                                    Day = ms.Day ?? "",
                                    Room = ms.venue ?? "N/A",
                                    Date = pastDate,
                                    Status = "Missed Attendance",
                                    Type = "MissedAttendance",
                                    RescheduleStatus = (string)null,
                                    RescheduledDate = (string)null,
                                    RescheduledTime = (string)null,
                                    RescheduledVenue = (string)null
                                });
                            }
                        }
                    }
                }

                return Ok(list);
            }
            catch (Exception ex)
            {
                try { System.IO.File.AppendAllText("D:\\Fyp_Project\\AdminErrorLog.txt", $"{DateTime.Now}: GetMissedClasses ERROR: {ex.Message}\nStackTrace: {ex.StackTrace}" + Environment.NewLine); } catch { }
                return InternalServerError(ex);
            }
        }

        [HttpPost]
        [Route("api/teacher/reschedule/request")]
        public IHttpActionResult RequestReschedule([FromBody] JObject data)
        {
            if (data == null) return BadRequest("Invalid request");

            int teacherId = data["TeacherId"] != null ? Convert.ToInt32(data["TeacherId"]) : 0;
            int secId = data["SecId"] != null ? Convert.ToInt32(data["SecId"]) : 0;
            string subject = data["Subject"]?.ToString() ?? "";
            DateTime originalDate = data["OriginalDate"] != null ? Convert.ToDateTime(data["OriginalDate"]) : DateTime.Today;
            DateTime rescheduledDate = data["RescheduledDate"] != null ? Convert.ToDateTime(data["RescheduledDate"]) : DateTime.Today;
            string timeSlot = data["TimeSlot"]?.ToString() ?? "";
            string venue = data["Venue"]?.ToString() ?? "";
            string reason = data["Reason"]?.ToString() ?? "";

            if (teacherId <= 0 || secId <= 0) return BadRequest("Missing required fields");

            try
            {
                using (var db = new AppDbContext())
                {
                    var req = new RescheduleRequest
                    {
                        tid = teacherId,
                        sec_id = secId,
                        subject = subject,
                        original_date = originalDate.Date,
                        rescheduled_date = rescheduledDate.Date,
                        time_slot = timeSlot,
                        venue = venue,
                        reason = reason,
                        status = "Pending",
                        created_at = DateTime.Now
                    };

                    db.RescheduleRequests.Add(req);
                    db.SaveChanges();

                    int newId = req.reschedule_id;

                    // Also insert notification for Admin
                    Random rnd = new Random();
                    int notId;
                    do
                    {
                        notId = rnd.Next(100000, 9999999);
                    } while (db.Notifications.Any(n => n.NotId == notId));

                    db.Notifications.Add(new Notification
                    {
                        NotId = notId,
                        Title = "Class Reschedule Request",
                        Message = $"Teacher requested to reschedule {subject} to {rescheduledDate:yyyy-MM-dd} ({timeSlot}) in {venue}",
                        Date = DateTime.Now,
                        IsRead = false
                    });

                    db.SaveChanges();

                    return Ok(new { message = "Reschedule request submitted successfully.", RescheduleId = newId });
                }
            }
            catch (Exception ex)
            {
                try { System.IO.File.AppendAllText("D:\\Fyp_Project\\AdminErrorLog.txt", $"{DateTime.Now}: RequestReschedule ERROR: {ex.Message}\nStackTrace: {ex.StackTrace}" + Environment.NewLine); } catch { }
                return InternalServerError(ex);
            }
        }

        [HttpGet]
        [Route("api/teacher/{id}/reschedules")]
        public IHttpActionResult GetReschedules(int id)
        {
            try
            {
                using (var db = new AppDbContext())
                {
                    var rawList = (from rr in db.RescheduleRequests
                                   where rr.tid == id
                                   join s in db.Sections on rr.sec_id equals s.sec_id into gS
                                   from s in gS.DefaultIfEmpty()
                                   join c in db.Courses on s.course_id equals c.course_id into gC
                                   from c in gC.DefaultIfEmpty()
                                   orderby rr.created_at descending
                                   select new
                                   {
                                       RescheduleId = rr.reschedule_id,
                                       SecId = rr.sec_id,
                                       Section = s != null ? s.sec_name : "Unknown Section",
                                       Subject = rr.subject ?? (c != null ? c.course_name : "Unknown Subject"),
                                       OriginalDate = rr.original_date,
                                       RescheduledDate = rr.rescheduled_date,
                                       TimeSlot = rr.time_slot ?? "N/A",
                                       Venue = rr.venue ?? "N/A",
                                       Reason = rr.reason ?? "",
                                       Status = rr.status ?? "Pending",
                                       CreatedAt = rr.created_at ?? DateTime.Now
                                   }).ToList();

                    var list = rawList.Select(rr => new
                    {
                        rr.RescheduleId,
                        rr.SecId,
                        rr.Section,
                        rr.Subject,
                        OriginalDate = rr.OriginalDate.HasValue ? rr.OriginalDate.Value.ToString("yyyy-MM-dd") : "N/A",
                        RescheduledDate = rr.RescheduledDate.HasValue ? rr.RescheduledDate.Value.ToString("yyyy-MM-dd") : null,
                        rr.TimeSlot,
                        rr.Venue,
                        rr.Reason,
                        rr.Status,
                        rr.CreatedAt
                    }).ToList();

                    return Ok(list);
                }
            }
            catch (Exception ex)
            {
                try { System.IO.File.AppendAllText("D:\\Fyp_Project\\AdminErrorLog.txt", $"{DateTime.Now}: GetReschedules ERROR: {ex.Message}\nStackTrace: {ex.StackTrace}" + Environment.NewLine); } catch { }
                return InternalServerError(ex);
            }
        }

        [HttpPost]
        [Route("api/class/cancel")]
        public IHttpActionResult CancelClass([FromBody] JObject data)
        {
            if (data == null) 
                return BadRequest("Invalid request");

            int teacherId = data["TeacherId"] != null ? Convert.ToInt32(data["TeacherId"]) : 0;
            int secId = data["SecId"] != null ? Convert.ToInt32(data["SecId"]) : 0;
            string subject = data["Subject"]?.ToString() ?? "";
            DateTime date = data["Date"] != null ? Convert.ToDateTime(data["Date"]) : DateTime.Today;
            string reason = data["Reason"]?.ToString() ?? "Teacher unavailable";

            if (teacherId <= 0) 
                return BadRequest("Invalid request or Teacher ID missing");

            try
            {
                using (var db = new AppDbContext())
                {
                    // 1. Mark as cancelled in CancelledClass table
                    var cancel = new CancelledClass
                    {
                        sec_id = secId,
                        cancel_date = date.Date,
                        subject = subject,
                        Tid = teacherId,
                        reason = reason
                    };
                    db.CancelledClasses.Add(cancel);

                    // Determine slot type (Lab vs LT)
                    string slotType = "LT";
                    if (subject.IndexOf("lab", StringComparison.OrdinalIgnoreCase) >= 0)
                    {
                        slotType = "Lab";
                    }
                    else
                    {
                        var ttSlot = db.TimeTables.FirstOrDefault(t => t.sec_id == secId && (t.Tid == teacherId || teacherId == 0));
                        if (ttSlot != null && !string.IsNullOrEmpty(ttSlot.venue) && ttSlot.venue.IndexOf("lab", StringComparison.OrdinalIgnoreCase) >= 0)
                        {
                            slotType = "Lab";
                        }
                    }

                    // 2. Automatically insert RescheduleRequest with status 'Pending Admin'
                    var resched = new RescheduleRequest
                    {
                        tid = teacherId,
                        sec_id = secId,
                        subject = subject,
                        original_date = date.Date,
                        slot_type = slotType,
                        reason = reason,
                        status = "Pending Admin",
                        created_at = DateTime.Now
                    };
                    db.RescheduleRequests.Add(resched);

                    // Fetch teacher name and section name for notifications
                    string teacherName = db.Teachers.Where(t => t.Tid == teacherId).Select(t => t.Name).FirstOrDefault() ?? "Teacher";
                    string secName = db.Sections.Where(s => s.sec_id == secId).Select(s => s.sec_name).FirstOrDefault() ?? "Section";

                    // 3. Get all students in this section to send individual notifications
                    var studentIds = db.Enrollments
                                       .Where(e => e.sec_id == secId && !string.IsNullOrEmpty(e.sid))
                                       .Select(e => e.sid)
                                       .Distinct()
                                       .ToList();

                    // 4. Send notification to each student with reason
                    Random rnd = new Random();
                    string studentMsg = $"Your {subject} ({secName}) class on {date:yyyy-MM-dd} has been cancelled. Reason: {reason}";
                    foreach (var sid in studentIds)
                    {
                        int notId;
                        do
                        {
                            notId = rnd.Next(100000, 9999999);
                        } while (db.Notifications.Any(n => n.NotId == notId));

                        db.Notifications.Add(new Notification
                        {
                            NotId = notId,
                            sid = sid,
                            Title = "Class Cancelled",
                            Message = studentMsg,
                            Date = DateTime.Now,
                            IsRead = false
                        });
                    }

                    // 5. Send notification to Admin with slot type and reason
                    int adminNotId;
                    do
                    {
                        adminNotId = rnd.Next(100000, 9999999);
                    } while (db.Notifications.Any(n => n.NotId == adminNotId));

                    string adminMsg = $"Teacher {teacherName} cancelled {subject} ({secName}) on {date:yyyy-MM-dd}. Slot Type: {slotType}. Reason: {reason}";
                    db.Notifications.Add(new Notification
                    {
                        NotId = adminNotId,
                        Title = "Class Cancelled & Reschedule Needed",
                        Message = adminMsg,
                        Date = DateTime.Now,
                        IsRead = false
                    });

                    db.SaveChanges();
                }

                return Ok(new { message = "Class cancelled and students & admin notified" });
            }
            catch (Exception ex)
            {
                try { System.IO.File.AppendAllText("D:\\Fyp_Project\\AdminErrorLog.txt", $"{DateTime.Now}: CancelClass ERROR: {ex.Message}\nStackTrace: {ex.StackTrace}" + Environment.NewLine); } catch { }
                return InternalServerError(ex);
            }
        }

        [HttpPost]
        [Route("api/teacher/reschedule/accept")]
        public IHttpActionResult AcceptReschedule([FromBody] JObject data)
        {
            if (data == null) return BadRequest("Invalid request");
            int reschedId = data["RescheduleId"] != null ? Convert.ToInt32(data["RescheduleId"]) : 0;
            if (reschedId <= 0) return BadRequest("Reschedule ID is required");

            try
            {
                using (var db = new AppDbContext())
                {
                    var rr = db.RescheduleRequests.FirstOrDefault(r => r.reschedule_id == reschedId);
                    if (rr == null) return NotFound();

                    rr.status = "Confirmed";

                    string teacherName = db.Teachers.Where(t => t.Tid == rr.tid).Select(t => t.Name).FirstOrDefault() ?? "Teacher";
                    string section = db.Sections.Where(s => s.sec_id == rr.sec_id).Select(s => s.sec_name).FirstOrDefault() ?? "N/A";
                    string subject = rr.subject ?? "";
                    string timeSlot = rr.time_slot ?? "";
                    string venue = rr.venue ?? "";
                    string dateStr = rr.rescheduled_date.HasValue ? rr.rescheduled_date.Value.ToString("yyyy-MM-dd (dddd)") : "upcoming date";

                    Random rnd = new Random();

                    // 1. Notify Admin
                    int admNotId;
                    do
                    {
                        admNotId = rnd.Next(100000, 9999999);
                    } while (db.Notifications.Any(n => n.NotId == admNotId));

                    db.Notifications.Add(new Notification
                    {
                        NotId = admNotId,
                        Title = "Reschedule Confirmed",
                        Message = $"Teacher {teacherName} accepted rescheduled slot for {subject} ({section}) on {dateStr} at {timeSlot} in {venue}.",
                        Date = DateTime.Now,
                        IsRead = false
                    });

                    // 2. Notify all students of this section
                    var studentIds = db.Enrollments
                                       .Where(e => e.sec_id == rr.sec_id && !string.IsNullOrEmpty(e.sid))
                                       .Select(e => e.sid)
                                       .Distinct()
                                       .ToList();

                    string studentMsg = $"Important Notice: Your rescheduled class for {subject} ({section}) is scheduled on {dateStr} at {timeSlot} in venue {venue}. Please attend.";
                    foreach (var sid in studentIds)
                    {
                        int stdNotId;
                        do
                        {
                            stdNotId = rnd.Next(100000, 9999999);
                        } while (db.Notifications.Any(n => n.NotId == stdNotId));

                        db.Notifications.Add(new Notification
                        {
                            NotId = stdNotId,
                            sid = sid,
                            Title = "Class Rescheduled Notice",
                            Message = studentMsg,
                            Date = DateTime.Now,
                            IsRead = false
                        });
                    }

                    db.SaveChanges();
                }

                return Ok(new { message = "Reschedule accepted successfully. Admin and students notified." });
            }
            catch (Exception ex)
            {
                try { System.IO.File.AppendAllText("D:\\Fyp_Project\\AdminErrorLog.txt", $"{DateTime.Now}: AcceptReschedule ERROR: {ex.Message}\nStackTrace: {ex.StackTrace}" + Environment.NewLine); } catch { }
                return InternalServerError(ex);
            }
        }

        [HttpGet]
        [Route("api/teacher/{id}/pending-count")]
        public IHttpActionResult GetPendingCount(int id)
        {
            try
            {
                using (var db = new AppDbContext())
                {
                    int totalCount = 0;

                    // 1. Unread General Notifications
                    totalCount += db.Notifications.Count(n => n.tid == id 
                                                           && (n.IsRead == false || n.IsRead == null)
                                                           && (n.is_cleared == false || n.is_cleared == null));

                    // 2. Incoming Pending Swap Requests
                    totalCount += db.SwapRequests.Count(s => s.target_tid == id 
                                                          && s.status == "Pending"
                                                          && (s.is_cleared_teacher == false || s.is_cleared_teacher == null));

                    // 3. Pending Student Recheck Requests
                    totalCount += (from r in db.RecheckRequests
                                   join a in db.Attendances on r.att_id equals a.att_id
                                   join e in db.Enrollments on a.Eid equals e.Eid
                                   join s in db.Sections on e.sec_id equals s.sec_id
                                   where (s.Tid == id || s.Assistant_Tid == id) 
                                      && r.status == "Pending"
                                      && (r.is_cleared_teacher == false || r.is_cleared_teacher == null)
                                   select r.request_id).Count();

                    // 4. Pending Attendance Warnings
                    var slots = (from s in db.Sections
                                 join tt in db.TimeTables on s.sec_id equals tt.sec_id
                                 where ((tt.Tid != null && (tt.Tid == id || tt.Assistant_Tid == id))
                                        || (tt.Tid == null && (s.Tid == id || s.Assistant_Tid == id)))
                                 select new { s.sec_id, tt.Day }).Distinct().ToList();

                    var seenAlertKeys = new HashSet<string>();
                    var dismissedAlertKeys = db.DismissedAlerts.Where(d => d.tid == id).Select(d => d.alert_key).ToList();
                    var dismissedSet = new HashSet<string>(dismissedAlertKeys, StringComparer.OrdinalIgnoreCase);

                    for (int d = 1; d <= 7; d++)
                    {
                        DateTime checkDate = DateTime.Today.AddDays(-d);
                        string checkDayName = checkDate.DayOfWeek.ToString();

                        foreach (var sl in slots)
                        {
                            if (string.Equals(sl.Day?.Trim(), checkDayName, StringComparison.OrdinalIgnoreCase))
                            {
                                int secId = sl.sec_id;
                                string alertKey = $"{secId}|{checkDate:yyyy-MM-dd}";
                                if (!seenAlertKeys.Add(alertKey)) continue;
                                if (dismissedSet.Contains(alertKey)) continue;

                                bool hasAtt = (from a in db.Attendances
                                               join e in db.Enrollments on a.Eid equals e.Eid
                                               where e.sec_id == secId && a.att_date == checkDate.Date
                                               select a.att_id).Any();

                                if (!hasAtt)
                                {
                                    totalCount++;
                                }
                            }
                        }
                    }

                    return Ok(new { count = totalCount });
                }
            }
            catch (Exception ex)
            {
                try { System.IO.File.AppendAllText("D:\\Fyp_Project\\AdminErrorLog.txt", $"{DateTime.Now}: GetPendingCount ERROR: {ex.Message}\nStackTrace: {ex.StackTrace}" + Environment.NewLine); } catch { }
                return InternalServerError(ex);
            }
        }

        [HttpGet]
        [Route("api/teacher/{id}/requests")]
        public IHttpActionResult GetTeacherRequests(int id)
        {
            try
            {
                var list = new List<object>();
                using (var db = new AppDbContext())
                {
                    // 1. General Notifications for this teacher
                    var notifs = db.Notifications
                                   .Where(n => n.tid == id && (n.is_cleared == false || n.is_cleared == null))
                                   .OrderByDescending(n => n.Date)
                                   .ToList();

                    foreach (var n in notifs)
                    {
                        bool isRead = n.IsRead.HasValue && n.IsRead.Value;
                        list.Add(new
                        {
                            Type = "General",
                            NotId = n.NotId,
                            RequestId = n.NotId,
                            Title = n.Title ?? "Notice",
                            Message = n.Message ?? "",
                            Date = n.Date.HasValue ? n.Date.Value.ToString("yyyy-MM-dd HH:mm") : "",
                            RequestDate = n.Date ?? DateTime.Now,
                            Status = isRead ? "Read" : "Unread",
                            IsRead = isRead
                        });
                    }

                    // 2. Student Recheck Requests
                    var rechecks = (from r in db.RecheckRequests
                                    join st in db.Students on r.sid equals st.sid
                                    join a in db.Attendances on r.att_id equals a.att_id
                                    join e in db.Enrollments on a.Eid equals e.Eid
                                    join s in db.Sections on e.sec_id equals s.sec_id
                                    join c in db.Courses on s.course_id equals c.course_id
                                    where (s.Tid == id || s.Assistant_Tid == id)
                                       && (r.is_cleared_teacher == false || r.is_cleared_teacher == null)
                                    select new
                                    {
                                        RequestId = r.request_id,
                                        StudentName = st.Name,
                                        StudentId = st.sid,
                                        CourseName = c.course_name,
                                        SectionName = s.sec_name,
                                        AttDate = a.att_date,
                                        Status = r.status,
                                        RequestDate = r.request_date,
                                        AttId = r.att_id
                                    }).ToList();

                    foreach (var r in rechecks)
                    {
                        list.Add(new
                        {
                            Type = "Recheck",
                            RequestId = r.RequestId,
                            StudentName = (object)r.StudentName,
                            StudentId = r.StudentId ?? "",
                            CourseName = (object)r.CourseName,
                            SectionName = (object)r.SectionName,
                            AttDate = (object)r.AttDate,
                            Status = (object)r.Status,
                            RequestDate = (object)r.RequestDate,
                            AttId = r.AttId
                        });
                    }

                    // 3. Past classes in last 14 days where attendance is locked or pending warning
                    var slots = (from s in db.Sections
                                 join c in db.Courses on s.course_id equals c.course_id
                                 join tt in db.TimeTables on s.sec_id equals tt.sec_id
                                 where ((tt.Tid != null && (tt.Tid == id || tt.Assistant_Tid == id))
                                        || (tt.Tid == null && (s.Tid == id || s.Assistant_Tid == id)))
                                 select new
                                 {
                                     s.sec_id,
                                     c.course_name,
                                     s.sec_name,
                                     tt.Day,
                                     tt.Time
                                 }).Distinct().ToList();

                    var seenAlertKeys = new HashSet<string>();
                    var dismissedAlertKeys = db.DismissedAlerts.Where(d => d.tid == id).Select(d => d.alert_key).ToList();
                    var dismissedSet = new HashSet<string>(dismissedAlertKeys, StringComparer.OrdinalIgnoreCase);

                    for (int d = 1; d <= 14; d++)
                    {
                        DateTime checkDate = DateTime.Today.AddDays(-d);
                        string checkDayName = checkDate.DayOfWeek.ToString();

                        foreach (var sl in slots)
                        {
                            if (string.Equals(sl.Day?.Trim(), checkDayName, StringComparison.OrdinalIgnoreCase))
                            {
                                int secId = sl.sec_id;
                                string courseName = sl.course_name;
                                string secName = sl.sec_name;
                                string time = sl.Time;

                                string alertKey = $"{secId}|{checkDate:yyyy-MM-dd}";
                                if (!seenAlertKeys.Add(alertKey)) continue;
                                if (dismissedSet.Contains(alertKey)) continue;

                                bool hasAtt = (from a in db.Attendances
                                               join e in db.Enrollments on a.Eid equals e.Eid
                                               where e.sec_id == secId && a.att_date == checkDate.Date
                                               select a.att_id).Any();

                                if (!hasAtt)
                                {
                                    int daysAgo = d;
                                    if (daysAgo > 7)
                                    {
                                        list.Add(new
                                        {
                                            Type = "AttendanceLock",
                                            RequestId = -1,
                                            AlertKey = alertKey,
                                            StudentName = "Attendance Locked",
                                            StudentId = "",
                                            CourseName = courseName,
                                            SectionName = secName,
                                            Subject = courseName,
                                            Section = secName,
                                            AttDate = checkDate,
                                            Date = checkDate.ToString("yyyy-MM-dd"),
                                            Status = "Locked",
                                            RequestDate = checkDate,
                                            Time = time,
                                            Message = $"Attendance for {courseName} ({secName}) on {checkDate:dddd, MMM dd} was NOT marked within 7 days and is permanently LOCKED."
                                        });
                                    }
                                    else if (daysAgo >= 5)
                                    {
                                        int daysRemaining = 7 - daysAgo;
                                        list.Add(new
                                        {
                                            Type = "AttendanceLock",
                                            RequestId = -1,
                                            AlertKey = alertKey,
                                            StudentName = "Attendance Pending Warning",
                                            StudentId = "",
                                            CourseName = courseName,
                                            SectionName = secName,
                                            Subject = courseName,
                                            Section = secName,
                                            AttDate = checkDate,
                                            Date = checkDate.ToString("yyyy-MM-dd"),
                                            Status = "Pending",
                                            RequestDate = checkDate,
                                            Time = time,
                                            Message = $"Attendance for {courseName} ({secName}) on {checkDate:dddd, MMM dd} is pending and will lock in {daysRemaining} day(s)!"
                                        });
                                    }
                                }
                            }
                        }
                    }
                }

                return Ok(list);
            }
            catch (Exception ex)
            {
                try { System.IO.File.AppendAllText("D:\\Fyp_Project\\AdminErrorLog.txt", $"{DateTime.Now}: GetTeacherRequests ERROR: {ex.Message}\nStackTrace: {ex.StackTrace}" + Environment.NewLine); } catch { }
                return InternalServerError(ex);
            }
        }

        [HttpPost]
        [Route("api/teacher/{id}/notifications/mark-read")]
        public IHttpActionResult MarkNotificationsRead(int id)
        {
            try
            {
                using (var db = new AppDbContext())
                {
                    var notifs = db.Notifications.Where(n => n.tid == id && (n.IsRead == false || n.IsRead == null)).ToList();
                    foreach (var n in notifs)
                    {
                        n.IsRead = true;
                    }
                    db.SaveChanges();
                    return Ok(new { message = "Marked read" });
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }

        [HttpPost]
        [Route("api/teacher/{id}/notifications/clear")]
        public IHttpActionResult ClearAllTeacherNotifications(int id)
        {
            try
            {
                using (var db = new AppDbContext())
                {
                    // 1. Mark General Notifications as cleared
                    var notifs = db.Notifications.Where(n => n.tid == id).ToList();
                    foreach (var n in notifs)
                    {
                        n.is_cleared = true;
                        n.IsRead = true;
                    }

                    // 2. Mark Recheck Requests as cleared for teacher
                    var rechecks = (from r in db.RecheckRequests
                                    join a in db.Attendances on r.att_id equals a.att_id
                                    join e in db.Enrollments on a.Eid equals e.Eid
                                    join s in db.Sections on e.sec_id equals s.sec_id
                                    where (s.Tid == id || s.Assistant_Tid == id)
                                    select r).ToList();
                    foreach (var r in rechecks)
                    {
                        r.is_cleared_teacher = true;
                    }

                    // 3. Mark Swap Requests as cleared for teacher
                    var swaps = db.SwapRequests.Where(s => s.target_tid == id || s.requester_tid == id).ToList();
                    foreach (var s in swaps)
                    {
                        s.is_cleared_teacher = true;
                    }

                    // 4. Dismiss all past AttendanceLock alerts for this teacher
                    var slots = (from s in db.Sections
                                 join tt in db.TimeTables on s.sec_id equals tt.sec_id
                                 where ((tt.Tid != null && (tt.Tid == id || tt.Assistant_Tid == id))
                                        || (tt.Tid == null && (s.Tid == id || s.Assistant_Tid == id)))
                                 select new { s.sec_id, tt.Day }).Distinct().ToList();

                    var existingDismissed = db.DismissedAlerts.Where(d => d.tid == id).Select(d => d.alert_key).ToList();
                    var existingSet = new HashSet<string>(existingDismissed, StringComparer.OrdinalIgnoreCase);

                    for (int d = 1; d <= 14; d++)
                    {
                        DateTime dt = DateTime.Today.AddDays(-d);
                        string dName = dt.DayOfWeek.ToString();
                        foreach (var sl in slots)
                        {
                            if (string.Equals(sl.Day?.Trim(), dName, StringComparison.OrdinalIgnoreCase))
                            {
                                string aKey = $"{sl.sec_id}|{dt:yyyy-MM-dd}";
                                if (!existingSet.Contains(aKey))
                                {
                                    existingSet.Add(aKey);
                                    db.DismissedAlerts.Add(new DismissedAlert
                                    {
                                        tid = id,
                                        alert_key = aKey,
                                        created_at = DateTime.Now
                                    });
                                }
                            }
                        }
                    }

                    db.SaveChanges();
                    return Ok(new { message = "All notifications cleared successfully" });
                }
            }
            catch (Exception ex)
            {
                try { System.IO.File.AppendAllText("D:\\Fyp_Project\\AdminErrorLog.txt", $"{DateTime.Now}: ClearAllTeacherNotifications ERROR: {ex.Message}\nStackTrace: {ex.StackTrace}" + Environment.NewLine); } catch { }
                return InternalServerError(ex);
            }
        }

        [HttpPost]
        [Route("api/teacher/{id}/notifications/clear-selected")]
        public IHttpActionResult ClearSelectedNotifications(int id, [FromBody] JObject data)
        {
            if (data == null || data["items"] == null) return BadRequest("Invalid items");
            try
            {
                using (var db = new AppDbContext())
                {
                    var items = data["items"] as JArray;
                    if (items != null)
                    {
                        foreach (var item in items)
                        {
                            string type = item["type"]?.ToString();
                            if (type == "General")
                            {
                                int notId = item["id"] != null ? Convert.ToInt32(item["id"]) : 0;
                                if (notId > 0)
                                {
                                    var n = db.Notifications.FirstOrDefault(x => x.NotId == notId && x.tid == id);
                                    if (n != null)
                                    {
                                        n.is_cleared = true;
                                        n.IsRead = true;
                                    }
                                }
                            }
                            else if (type == "Swap")
                            {
                                int swapId = item["id"] != null ? Convert.ToInt32(item["id"]) : 0;
                                if (swapId > 0)
                                {
                                    var sw = db.SwapRequests.FirstOrDefault(x => x.swap_id == swapId && (x.target_tid == id || x.requester_tid == id));
                                    if (sw != null)
                                    {
                                        sw.is_cleared_teacher = true;
                                    }
                                }
                            }
                            else if (type == "Recheck")
                            {
                                int reqId = item["id"] != null ? Convert.ToInt32(item["id"]) : 0;
                                if (reqId > 0)
                                {
                                    var r = db.RecheckRequests.FirstOrDefault(x => x.request_id == reqId);
                                    if (r != null)
                                    {
                                        r.is_cleared_teacher = true;
                                    }
                                }
                            }
                            else if (type == "AttendanceLock")
                            {
                                string key = item["key"]?.ToString();
                                if (!string.IsNullOrEmpty(key))
                                {
                                    bool exists = db.DismissedAlerts.Any(x => x.tid == id && x.alert_key == key);
                                    if (!exists)
                                    {
                                        db.DismissedAlerts.Add(new DismissedAlert
                                        {
                                            tid = id,
                                            alert_key = key,
                                            created_at = DateTime.Now
                                        });
                                    }
                                }
                            }
                        }
                    }

                    db.SaveChanges();
                    return Ok(new { message = "Selected notifications cleared successfully" });
                }
            }
            catch (Exception ex)
            {
                try { System.IO.File.AppendAllText("D:\\Fyp_Project\\AdminErrorLog.txt", $"{DateTime.Now}: ClearSelectedNotifications ERROR: {ex.Message}\nStackTrace: {ex.StackTrace}" + Environment.NewLine); } catch { }
                return InternalServerError(ex);
            }
        }

        [HttpPost]
        [Route("api/teacher/request/respond")]
        public IHttpActionResult RespondToRequest([FromBody] JObject data)
        {
            if (data == null) return BadRequest();
            try
            {
                string status = data["Status"]?.ToString() ?? "";
                int requestId = data["RequestId"] != null ? Convert.ToInt32(data["RequestId"]) : 0;
                int attId = data["AttId"] != null ? Convert.ToInt32(data["AttId"]) : 0;

                using (var db = new AppDbContext())
                {
                    var req = db.RecheckRequests.FirstOrDefault(r => r.request_id == requestId);
                    if (req != null)
                    {
                        req.status = status;
                    }

                    string oldStatus = null;
                    if (string.Equals(status, "Approved", StringComparison.OrdinalIgnoreCase))
                    {
                        var att = db.Attendances.FirstOrDefault(a => a.att_id == attId);
                        if (att != null)
                        {
                            oldStatus = att.status;
                            att.status = "Present";
                        }
                    }

                    db.SaveChanges();

                    if (string.Equals(status, "Approved", StringComparison.OrdinalIgnoreCase) && attId > 0)
                    {
                        SmartAttendance_API.DAL.BlockchainClient.AddBlock(new
                        {
                            action = "UPDATE",
                            attId = attId,
                            requestId = requestId,
                            oldStatus = oldStatus ?? "Absent",
                            newStatus = "Present",
                            updatedBy = "Teacher (Recheck Approved)"
                        });
                    }

                    return Ok(new { message = "Response processed successfully" });
                }
            }
            catch (Exception ex)
            {
                try { System.IO.File.AppendAllText("D:\\Fyp_Project\\AdminErrorLog.txt", $"{DateTime.Now}: RespondToRequest ERROR: {ex.Message}\nStackTrace: {ex.StackTrace}" + Environment.NewLine); } catch { }
                return InternalServerError(ex);
            }
        }

        private string GetTeacherInitials(string name)
        {
            if (string.IsNullOrWhiteSpace(name)) return "T";
            string clean = name.Replace("Dr.", "").Replace("Ms.", "").Replace("Mr.", "").Trim();
            var parts = clean.Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
            if (parts.Length == 1) return parts[0].Substring(0, Math.Min(2, parts[0].Length)).ToUpper();
            return (parts[0][0].ToString() + parts[parts.Length - 1][0].ToString()).ToUpper();
        }

        [HttpGet]
        [Route("api/teacher/swap/eligible-teachers")]
        public IHttpActionResult GetEligibleSwapTeachers(int secId, int requesterId, string date = null, int? timetableId = null)
        {
            try
            {
                var list = new List<object>();
                using (var db = new AppDbContext())
                {
                    // Check source slot category if timetableId is provided
                    string sourceCategory = null;
                    if (timetableId.HasValue && timetableId.Value > 0)
                    {
                        var sourceSlot = db.TimeTables.FirstOrDefault(t => t.timetable_id == timetableId.Value);
                        if (sourceSlot != null)
                        {
                            sourceCategory = GetSlotCategory(sourceSlot.venue);
                            if (sourceCategory == "online")
                            {
                                // Online classes cannot be swapped
                                return Ok(list);
                            }
                        }
                    }

                    // 1. Get the section name (e.g. BSCS-6A) for the current secId
                    var section = db.Sections.FirstOrDefault(s => s.sec_id == secId);
                    if (section == null) return Ok(list);

                    string secName = section.sec_name.Trim().ToLowerInvariant();

                    string dayName = null;
                    if (!string.IsNullOrEmpty(date) && DateTime.TryParse(date, out DateTime parsedDate))
                    {
                        dayName = parsedDate.DayOfWeek.ToString().ToLowerInvariant();
                    }

                    var query = from t in db.TimeTables
                                join s in db.Sections on t.sec_id equals s.sec_id
                                join c in db.Courses on s.course_id equals c.course_id
                                join tr in db.Teachers on (t.Tid ?? s.Tid) equals tr.Tid
                                where s.sec_name.ToLower() == secName && tr.Tid != requesterId
                                select new
                                {
                                    tr.Tid,
                                    tr.Name,
                                    c.course_name,
                                    s.sec_name,
                                    t.Time,
                                    t.Day,
                                    t.venue,
                                    s.sec_id,
                                    t.timetable_id
                                };

                    if (!string.IsNullOrEmpty(dayName))
                    {
                        query = query.Where(x => x.Day.ToLower() == dayName);
                    }

                    var results = query.ToList();

                    foreach (var r in results)
                    {
                        string candidateCategory = GetSlotCategory(r.venue);
                        if (candidateCategory == "online")
                        {
                            // Online classes cannot be swapped
                            continue;
                        }
                        if (!string.IsNullOrEmpty(sourceCategory) && candidateCategory != sourceCategory)
                        {
                            // Lab can only swap with Lab, LT can only swap with LT
                            continue;
                        }

                        string name = r.Name;
                        string timeStr = r.Time;
                        string dayStr = r.Day;
                        int candTimetableId = r.timetable_id;

                        list.Add(new
                        {
                            TimetableId = candTimetableId,
                            TeacherId = r.Tid,
                            TeacherName = name,
                            Initials = GetTeacherInitials(name),
                            Subject = r.course_name,
                            Section = r.sec_name,
                            Day = dayStr,
                            Time = $"{timeStr} ({dayStr})",
                            RawTime = timeStr,
                            Room = r.venue,
                            SlotType = candidateCategory == "lab" ? "Lab" : "Lecture",
                            SecId = r.sec_id
                        });
                    }
                }

                return Ok(list);
            }
            catch (Exception ex)
            {
                try { System.IO.File.AppendAllText("D:\\Fyp_Project\\AdminErrorLog.txt", $"{DateTime.Now}: GetEligibleSwapTeachers ERROR: {ex.Message}\nStackTrace: {ex.StackTrace}" + Environment.NewLine); } catch { }
                return InternalServerError(ex);
            }
        }

        [HttpPost]
        [Route("api/teacher/swap/request")]
        public IHttpActionResult SendSwapRequest([FromBody] JObject data)
        {
            if (data == null)
                return BadRequest("Invalid swap request parameters.");

            int requesterTid = data["RequesterTid"] != null ? Convert.ToInt32(data["RequesterTid"]) : 0;
            int targetTid = data["TargetTid"] != null ? Convert.ToInt32(data["TargetTid"]) : 0;
            int secId = data["SecId"] != null ? Convert.ToInt32(data["SecId"]) : 0;
            int? targetSecId = data["TargetSecId"] != null && data["TargetSecId"].Type != JTokenType.Null ? (int?)Convert.ToInt32(data["TargetSecId"]) : null;
            int? timetableId = data["TimetableId"] != null && data["TimetableId"].Type != JTokenType.Null ? (int?)Convert.ToInt32(data["TimetableId"]) : null;
            int? targetTimetableId = data["TargetTimetableId"] != null && data["TargetTimetableId"].Type != JTokenType.Null ? (int?)Convert.ToInt32(data["TargetTimetableId"]) : null;
            DateTime swapDate = data["SwapDate"] != null ? Convert.ToDateTime(data["SwapDate"]) : DateTime.Today;

            if (requesterTid <= 0 || targetTid <= 0)
                return BadRequest("Invalid swap request parameters.");

            try
            {
                using (var db = new AppDbContext())
                {
                    if (timetableId.HasValue || targetTimetableId.HasValue)
                    {
                        var srcSlot = timetableId.HasValue ? db.TimeTables.FirstOrDefault(t => t.timetable_id == timetableId.Value) : null;
                        var tgtSlot = targetTimetableId.HasValue ? db.TimeTables.FirstOrDefault(t => t.timetable_id == targetTimetableId.Value) : null;

                        string srcCat = srcSlot != null ? GetSlotCategory(srcSlot.venue) : null;
                        string tgtCat = tgtSlot != null ? GetSlotCategory(tgtSlot.venue) : null;

                        if (srcCat == "online" || tgtCat == "online")
                            return BadRequest("Online classes cannot be swapped.");

                        if (!string.IsNullOrEmpty(srcCat) && !string.IsNullOrEmpty(tgtCat) && srcCat != tgtCat)
                            return BadRequest("Lab classes can only be swapped with Lab classes, and LT classes can only be swapped with LT classes.");
                    }
                    var req = new SwapRequest
                    {
                        requester_tid = requesterTid,
                        target_tid = targetTid,
                        sec_id = secId,
                        target_sec_id = targetSecId,
                        swap_date = swapDate.Date,
                        status = "Pending",
                        created_at = DateTime.Now
                    };

                    db.SwapRequests.Add(req);
                    db.SaveChanges();

                    return Ok(new { message = "Swap request sent successfully", swapId = req.swap_id });
                }
            }
            catch (Exception ex)
            {
                try { System.IO.File.AppendAllText("D:\\Fyp_Project\\AdminErrorLog.txt", $"{DateTime.Now}: SendSwapRequest ERROR: {ex.Message}\nStackTrace: {ex.StackTrace}" + Environment.NewLine); } catch { }
                return InternalServerError(ex);
            }
        }

        [HttpGet]
        [Route("api/teacher/{id}/swap-requests")]
        public IHttpActionResult GetSwapRequests(int id)
        {
            try
            {
                var list = new List<object>();
                using (var db = new AppDbContext())
                {
                    var rawSwaps = (from sr in db.SwapRequests
                                    where (sr.target_tid == id || sr.requester_tid == id)
                                       && (sr.is_cleared_teacher == false || sr.is_cleared_teacher == null)
                                    join tr1 in db.Teachers on sr.requester_tid equals tr1.Tid
                                    join tr2 in db.Teachers on sr.target_tid equals tr2.Tid
                                    join s in db.Sections on sr.sec_id equals s.sec_id
                                    join c in db.Courses on s.course_id equals c.course_id
                                    orderby sr.created_at descending
                                    select new
                                    {
                                        SwapId = sr.swap_id,
                                        RequesterId = sr.requester_tid,
                                        TargetId = sr.target_tid,
                                        RequesterName = tr1.Name,
                                        TargetName = tr2.Name,
                                        Subject = c.course_name,
                                        Section = s.sec_name,
                                        SecId = s.sec_id,
                                        sr.swap_date,
                                        sr.status,
                                        sr.created_at
                                    }).ToList();

                    var secIds = rawSwaps.Select(x => x.SecId).Distinct().ToList();
                    var timetables = db.TimeTables.Where(t => t.sec_id.HasValue && secIds.Contains(t.sec_id.Value)).ToList();

                    foreach (var s in rawSwaps)
                    {
                        int reqTid = s.RequesterId ?? 0;
                        int tgtTid = s.TargetId ?? 0;
                        bool isIncoming = tgtTid == id;
                        string partnerName = isIncoming ? s.RequesterName : s.TargetName;

                        var tt = timetables.FirstOrDefault(t => t.sec_id == s.SecId);

                        list.Add(new
                        {
                            SwapId = s.SwapId,
                            Direction = isIncoming ? "Incoming" : "Outgoing",
                            RequesterId = reqTid,
                            RequesterName = s.RequesterName,
                            TargetId = tgtTid,
                            TargetName = s.TargetName,
                            PartnerName = partnerName,
                            Subject = s.Subject,
                            Section = s.Section,
                            Time = tt != null ? (tt.Time ?? "N/A") : "N/A",
                            Room = tt != null ? (tt.venue ?? "N/A") : "N/A",
                            SwapDate = s.swap_date.ToString("yyyy-MM-dd"),
                            Status = s.status ?? "Pending",
                            CreatedAt = s.created_at ?? DateTime.Now
                        });
                    }
                }

                return Ok(list);
            }
            catch (Exception ex)
            {
                try { System.IO.File.AppendAllText("D:\\Fyp_Project\\AdminErrorLog.txt", $"{DateTime.Now}: GetSwapRequests ERROR: {ex.Message}\nStackTrace: {ex.StackTrace}" + Environment.NewLine); } catch { }
                return InternalServerError(ex);
            }
        }

        [HttpPost]
        [Route("api/teacher/swap/respond")]
        public IHttpActionResult RespondToSwapRequest([FromBody] JObject data)
        {
            if (data == null) return BadRequest("Invalid request parameters.");

            int swapId = data["SwapId"] != null ? Convert.ToInt32(data["SwapId"]) : 0;
            string status = data["Status"]?.ToString() ?? "";

            if (swapId <= 0) return BadRequest("Invalid request parameters.");

            try
            {
                using (var db = new AppDbContext())
                {
                    // 1. Update SwapRequest status
                    var sr = db.SwapRequests.FirstOrDefault(s => s.swap_id == swapId);
                    if (sr == null) return NotFound();

                    sr.status = status;

                    // 2. Fetch swap details to send notifications
                    if (string.Equals(status, "Accepted", StringComparison.OrdinalIgnoreCase) || string.Equals(status, "Approved", StringComparison.OrdinalIgnoreCase))
                    {
                        string requesterName = db.Teachers.Where(t => t.Tid == sr.requester_tid).Select(t => t.Name).FirstOrDefault() ?? "Teacher";
                        string targetName = db.Teachers.Where(t => t.Tid == sr.target_tid).Select(t => t.Name).FirstOrDefault() ?? "Teacher";
                        var sectionObj = db.Sections.FirstOrDefault(s => s.sec_id == sr.sec_id);
                        string section = sectionObj?.sec_name ?? "Section";
                        string subject = (from s in db.Sections where s.sec_id == sr.sec_id join c in db.Courses on s.course_id equals c.course_id select c.course_name).FirstOrDefault() ?? "Subject";
                        string timeStr = db.TimeTables.Where(t => t.sec_id == sr.sec_id).Select(t => t.Time).FirstOrDefault() ?? "";

                        // Notify all students in this section about the swap
                        var studentIds = db.Enrollments
                                           .Where(e => e.sec_id == sr.sec_id && !string.IsNullOrEmpty(e.sid))
                                           .Select(e => e.sid)
                                           .Distinct()
                                           .ToList();

                        Random rnd = new Random();
                        string msgText = $"Notice: Teacher {requesterName} and Teacher {targetName} have swapped class {subject} ({section}) for {sr.swap_date:yyyy-MM-dd} at {timeStr}.";

                        foreach (var sid in studentIds)
                        {
                            int notId;
                            do
                            {
                                notId = rnd.Next(100000, 9999999);
                            } while (db.Notifications.Any(n => n.NotId == notId));

                            db.Notifications.Add(new Notification
                            {
                                NotId = notId,
                                sid = sid,
                                Title = "Class Swapped",
                                Message = msgText,
                                Date = DateTime.Now,
                                IsRead = false
                            });
                        }
                    }

                    db.SaveChanges();
                    return Ok(new { message = $"Swap request {status.ToLower()} successfully." });
                }
            }
            catch (Exception ex)
            {
                try { System.IO.File.AppendAllText("D:\\Fyp_Project\\AdminErrorLog.txt", $"{DateTime.Now}: RespondToSwapRequest ERROR: {ex.Message}\nStackTrace: {ex.StackTrace}" + Environment.NewLine); } catch { }
                return InternalServerError(ex);
            }
        }
    }

    public class TimetableItem
    {
        public int Id { get; set; }
        public string Subject { get; set; }
        public string TeacherName { get; set; }
        public string Section { get; set; }
        public string Time { get; set; }
        public string Day { get; set; }
        public string Room { get; set; }
        public bool Active { get; set; }
        public int SecId { get; set; }
        public string SecIds { get; set; }
        public string SessionName { get; set; }
        public int? SessionId { get; set; }
        public string SlotType { get; set; }
        public string SlotLabel { get; set; }
        public bool IsCombineTeachers { get; set; }
        public string MainTeacher { get; set; }
        public string AssistantTeacher { get; set; }
        public string SeniorTeacher { get; set; }
        public string JuniorTeacher { get; set; }
        public string CoTeacherName { get; set; }
        public string MyRole { get; set; }
    }
}
