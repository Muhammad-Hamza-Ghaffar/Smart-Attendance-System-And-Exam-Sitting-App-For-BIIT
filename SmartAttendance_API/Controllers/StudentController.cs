using SmartAttendance_API.Models;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Web.Http;
using System.Web.Http.Cors;

namespace SmartAttendance_API.Controllers
{
    [EnableCors(origins: "*", headers: "*", methods: "*")]
    public class StudentController : ApiController
    {
        [HttpGet]
        [Route("api/student/{id}/timetable")]
        public IHttpActionResult GetTimetable(string id, string day = null)
        {
            try
            {
                using (var db = new AppDbContext())
                {
                    var query = from e in db.Enrollments
                                where e.sid == id
                                join s in db.Sections on e.sec_id equals s.sec_id
                                join c in db.Courses on s.course_id equals c.course_id
                                join t in db.TimeTables on s.sec_id equals t.sec_id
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
                                select new
                                {
                                    t.timetable_id,
                                    c.course_name,
                                    trSlotName = trSlot != null ? trSlot.Name : null,
                                    trSlotAsstName = trSlotAsst != null ? trSlotAsst.Name : null,
                                    trName = tr != null ? tr.Name : null,
                                    trAsstName = trAsst != null ? trAsst.Name : null,
                                    s.sec_name,
                                    Time = t.Time,
                                    Day = t.Day,
                                    Venue = t.venue,
                                    s.sec_id,
                                    sn1Name = sn1 != null ? sn1.session_name : null,
                                    sn2Name = sn2 != null ? sn2.session_name : null,
                                    eSessionId = e.session_id,
                                    sSessionId = s.session_id
                                };

                    if (!string.IsNullOrEmpty(day))
                    {
                        string lowerDay = day.Trim().ToLowerInvariant();
                        query = query.Where(x => x.Day.ToLower() == lowerDay);
                    }

                    var rawList = query.ToList();
                    var list = new List<object>();
                    var seenIds = new HashSet<int>();

                    foreach (var item in rawList)
                    {
                        if (seenIds.Contains(item.timetable_id)) continue;
                        seenIds.Add(item.timetable_id);

                        string mainTeacher = !string.IsNullOrWhiteSpace(item.trSlotName) ? item.trSlotName : (!string.IsNullOrWhiteSpace(item.trName) ? item.trName : null);
                        string asstTeacher = !string.IsNullOrWhiteSpace(item.trSlotAsstName) ? item.trSlotAsstName : (!string.IsNullOrWhiteSpace(item.trAsstName) ? item.trAsstName : null);

                        string teacherName;
                        if (!string.IsNullOrWhiteSpace(mainTeacher) && !string.IsNullOrWhiteSpace(asstTeacher))
                            teacherName = $"{mainTeacher} & {asstTeacher}";
                        else if (!string.IsNullOrWhiteSpace(mainTeacher))
                            teacherName = mainTeacher;
                        else if (!string.IsNullOrWhiteSpace(asstTeacher))
                            teacherName = asstTeacher;
                        else
                            teacherName = "Faculty Member";

                        bool isCombine = (!string.IsNullOrWhiteSpace(mainTeacher) && !string.IsNullOrWhiteSpace(asstTeacher)) || teacherName.Contains("&") || teacherName.Contains(",");
                        string sessionName = !string.IsNullOrWhiteSpace(item.sn1Name) ? item.sn1Name : (!string.IsNullOrWhiteSpace(item.sn2Name) ? item.sn2Name : "N/A");
                        int? sessionId = item.eSessionId ?? item.sSessionId;

                        list.Add(new
                        {
                            Id = item.timetable_id,
                            Subject = item.course_name ?? "",
                            TeacherName = teacherName,
                            IsCombineTeachers = isCombine,
                            MainTeacher = mainTeacher ?? "Faculty Member",
                            AssistantTeacher = asstTeacher,
                            Section = item.sec_name ?? "",
                            Time = (item.Time ?? "").Trim(),
                            Day = (item.Day ?? "").Trim(),
                            Room = (item.Venue ?? "").Trim(),
                            SecId = item.sec_id,
                            Active = false,
                            SessionName = sessionName,
                            SessionId = sessionId
                        });
                    }

                    return Ok(list);
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }

        [HttpGet]
        [Route("api/student/{sid}/notifications")]
        public IHttpActionResult GetNotifications(string sid)
        {
            try
            {
                using (var db = new AppDbContext())
                {
                    var list = new List<object>();

                    // 1. Fetch Recheck Requests status changes
                    var rechecks = (from r in db.RecheckRequests
                                    join a in db.Attendances on r.att_id equals a.att_id
                                    join e in db.Enrollments on a.Eid equals e.Eid
                                    join s in db.Sections on e.sec_id equals s.sec_id
                                    join c in db.Courses on s.course_id equals c.course_id
                                    where r.sid == sid && (r.is_cleared == false || r.is_cleared == null)
                                    select new
                                    {
                                        Id = r.request_id,
                                        Type = "Recheck",
                                        Status = r.status,
                                        Date = r.request_date ?? a.att_date,
                                        Title = c.course_name,
                                        AttDate = a.att_date
                                    }).ToList();

                    foreach (var r in rechecks)
                    {
                        list.Add(new
                        {
                            Id = (object)r.Id,
                            Type = r.Type,
                            Status = r.Status,
                            Date = r.Date,
                            Title = r.Title,
                            Detail = r.AttDate.ToShortDateString()
                        });
                    }

                    // 2. Fetch General Notifications (Cancellations)
                    var notifs = (from n in db.Notifications
                                  where n.sid == sid
                                  orderby n.Date descending
                                  select new
                                  {
                                      Id = n.NotId,
                                      Type = "General",
                                      Status = n.Title,
                                      Date = n.Date ?? DateTime.Today,
                                      Title = n.Title,
                                      Detail = n.Message
                                  }).ToList();

                    foreach (var n in notifs)
                    {
                        list.Add(new
                        {
                            Id = (object)n.Id,
                            Type = n.Type,
                            Status = n.Status,
                            Date = n.Date,
                            Title = n.Title,
                            Detail = n.Detail
                        });
                    }

                    // Sort by date descending
                    list.Sort((a, b) => ((DateTime)((dynamic)b).Date).CompareTo(((DateTime)((dynamic)a).Date)));

                    return Ok(list);
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }

        [HttpPost]
        [Route("api/student/{sid}/notifications/clear")]
        public IHttpActionResult ClearNotifications(string sid)
        {
            try
            {
                using (var db = new AppDbContext())
                {
                    // Delete general notifications
                    var notifs = db.Notifications.Where(n => n.sid == sid).ToList();
                    if (notifs.Any())
                    {
                        db.Notifications.RemoveRange(notifs);
                    }

                    // Mark recheck requests as cleared
                    var rechecks = db.RecheckRequests.Where(r => r.sid == sid).ToList();
                    foreach (var r in rechecks)
                    {
                        r.is_cleared = true;
                    }

                    db.SaveChanges();
                    return Ok(new { message = "Notifications cleared" });
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }

        [HttpGet]
        [Route("api/student/{sid}/datesheet")]
        public IHttpActionResult GetDatesheet(string sid)
        {
            try
            {
                using (var db = new AppDbContext())
                {
                    // Fetch student info
                    var studentInfo = (from s in db.Students
                                       where s.sid == sid
                                       join e in db.Enrollments on s.sid equals e.sid into gE
                                       from e in gE.DefaultIfEmpty()
                                       join sec in db.Sections on e.sec_id equals sec.sec_id into gSec
                                       from sec in gSec.DefaultIfEmpty()
                                       select new
                                       {
                                           s.sid,
                                           s.Name,
                                           SectionName = sec != null ? sec.sec_name : "A"
                                       }).FirstOrDefault();

                    string sName = studentInfo?.Name ?? "Student";
                    string secName = studentInfo?.SectionName ?? "A";
                    if (secName.Contains("-"))
                    {
                        secName = secName.Split('-')[1];
                    }

                    string studentName = (sName.Equals("Student One", StringComparison.OrdinalIgnoreCase) || sName.Equals("Student", StringComparison.OrdinalIgnoreCase)) ? "Muhammad Hamza" : sName;
                    string studentSection = secName;

                    // Fetch datesheet items
                    var dsItems = db.DateSheets
                                    .OrderBy(d => d.exam_date)
                                    .ThenBy(d => d.datesheet_id)
                                    .ToList();

                    var datesheetList = new List<object>();
                    int index = 1;
                    foreach (var ds in dsItems)
                    {
                        datesheetList.Add(new
                        {
                            Id = index++,
                            PaperName = ds.paper_name,
                            CourseCode = ds.course_code,
                            Date = ds.exam_date.ToString("yyyy-MM-dd"),
                            Timing = ds.timing,
                            Shift = ds.shift,
                            Venue = ds.venue,
                            VenueType = ds.venue_type,
                            Block = ds.block,
                            Invigilator = ds.invigilator,
                            SeatNo = ds.seat_no
                        });
                    }

                    return Ok(new
                    {
                        StudentName = studentName,
                        RollNo = sid,
                        Program = "BSCS — 5th Semester",
                        Section = studentSection,
                        ExamSession = "Mid-Term — Oct 2026",
                        Datesheet = datesheetList
                    });
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }
    }
}
