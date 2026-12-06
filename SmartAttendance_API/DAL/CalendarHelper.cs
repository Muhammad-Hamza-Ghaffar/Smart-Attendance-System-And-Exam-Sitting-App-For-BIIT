using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.RegularExpressions;
using SmartAttendance_API.Models;

namespace SmartAttendance_API.DAL
{
    public class DayStatusResult
    {
        public string Date { get; set; }
        public string ActualDayName { get; set; }
        public string EffectiveDayName { get; set; }
        public string StatusType { get; set; } // Normal | Holiday | Exam | Break | StudentsWeek | DayOverride
        public bool IsHoliday { get; set; }
        public string Title { get; set; }
        public string Message { get; set; }
    }

    public static class CalendarHelper
    {
        private static bool _tablesEnsured = false;
        private static readonly object _lockObj = new object();

        public static void EnsureTablesExist(AppDbContext db)
        {
            if (_tablesEnsured) return;
            lock (_lockObj)
            {
                if (_tablesEnsured) return;

                string sql = @"
IF OBJECT_ID('dbo.AcademicCalendar', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.AcademicCalendar (
        calendar_id INT IDENTITY(1,1) PRIMARY KEY,
        session_name NVARCHAR(100) NOT NULL,
        title NVARCHAR(200) NOT NULL,
        event_type NVARCHAR(50) NOT NULL,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        is_holiday BIT NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT GETDATE()
    );
END

IF OBJECT_ID('dbo.DayScheduleOverride', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.DayScheduleOverride (
        override_id INT IDENTITY(1,1) PRIMARY KEY,
        target_date DATE NOT NULL,
        action_type NVARCHAR(50) NOT NULL,
        follow_day NVARCHAR(20) NULL,
        reason NVARCHAR(250) NULL,
        created_at DATETIME NOT NULL DEFAULT GETDATE()
    );
END";
                db.Database.ExecuteSqlCommand(sql);
                _tablesEnsured = true;
            }
        }

        private static string StripOrdinals(string input)
        {
            if (string.IsNullOrWhiteSpace(input)) return "";
            // Remove 1st, 2nd, 3rd, 4th -> 1, 2, 3, 4
            return Regex.Replace(input.Trim(), @"\b(\d{1,2})(st|nd|rd|th)\b", "$1", RegexOptions.IgnoreCase);
        }

        private static bool TryParseSingleDate(string raw, int baseYear, bool isFallSession, out DateTime parsed)
        {
            parsed = DateTime.MinValue;
            string cleaned = StripOrdinals(raw);
            if (string.IsNullOrWhiteSpace(cleaned)) return false;

            // Normalize multiple spaces
            cleaned = Regex.Replace(cleaned, @"\s+", " ").Trim();

            // Try direct parse if year is already included (e.g. 2026-08-31 or 31 Aug 2026)
            if (Regex.IsMatch(cleaned, @"\b\d{4}\b") && DateTime.TryParse(cleaned, CultureInfo.InvariantCulture, DateTimeStyles.None, out parsed))
            {
                parsed = parsed.Date;
                return true;
            }

            string[] formats = { "d MMM yyyy", "dd MMM yyyy", "d MMMM yyyy", "dd MMMM yyyy", "MMM d yyyy", "MMMM d yyyy" };
            if (DateTime.TryParseExact($"{cleaned} {baseYear}", formats, CultureInfo.InvariantCulture, DateTimeStyles.None, out parsed))
            {
                // In Fall semesters (e.g. Fall 2026), Jan/Feb dates belong to the next calendar year (2027)
                if (isFallSession && parsed.Month <= 3)
                {
                    parsed = parsed.AddYears(1);
                }
                parsed = parsed.Date;
                return true;
            }

            if (DateTime.TryParse($"{cleaned} {baseYear}", CultureInfo.InvariantCulture, DateTimeStyles.None, out parsed))
            {
                if (isFallSession && parsed.Month <= 3)
                {
                    parsed = parsed.AddYears(1);
                }
                parsed = parsed.Date;
                return true;
            }

            return false;
        }

        private static (string EventType, bool IsHoliday) ClassifyEvent(string title)
        {
            string t = (title ?? "").Trim().ToLowerInvariant();
            if (t.Contains("semester duration"))
                return ("Semester", false);
            if (t.Contains("exam") || t.Contains("mid") || t.Contains("final"))
                return ("Exam", true);
            if (t.Contains("break") || t.Contains("vacation"))
                return ("Break", true);
            if (t.Contains("students week") || t.Contains("student week"))
                return ("StudentsWeek", false);

            return ("Holiday", true);
        }

        public static (string SessionName, List<AcademicCalendar> Entries) ParseCalendarExcel(byte[] fileData, Func<string, string[]> splitCsvLine)
        {
            var rows = ExcelTimetableParser.ReadTabularRows(fileData, splitCsvLine);
            if (rows == null || rows.Count == 0)
                throw new InvalidOperationException("Academic calendar file is empty.");

            string sessionName = "Fall 2026";
            int baseYear = DateTime.Now.Year;
            bool isFallSession = true;

            int startRow = 0;
            var firstRow = rows[0];
            if (firstRow.Length >= 2)
            {
                string c0 = (firstRow[0] ?? "").Trim();
                string c1 = (firstRow[1] ?? "").Trim();

                // Header row like "Fall 2026" | "Events" or "Date" | "Event"
                if (c1.Equals("Events", StringComparison.OrdinalIgnoreCase) ||
                    c1.Equals("Event", StringComparison.OrdinalIgnoreCase) ||
                    c0.IndexOf("Fall", StringComparison.OrdinalIgnoreCase) >= 0 ||
                    c0.IndexOf("Spring", StringComparison.OrdinalIgnoreCase) >= 0 ||
                    c0.IndexOf("Summer", StringComparison.OrdinalIgnoreCase) >= 0 ||
                    c0.Equals("Date", StringComparison.OrdinalIgnoreCase))
                {
                    if (!c0.Equals("Date", StringComparison.OrdinalIgnoreCase) && !string.IsNullOrWhiteSpace(c0))
                    {
                        sessionName = c0;
                    }
                    startRow = 1;
                }
            }

            var yearMatch = Regex.Match(sessionName, @"\b(20\d{2})\b");
            if (yearMatch.Success && int.TryParse(yearMatch.Groups[1].Value, out int yr))
            {
                baseYear = yr;
            }
            isFallSession = sessionName.IndexOf("Fall", StringComparison.OrdinalIgnoreCase) >= 0;

            var entries = new List<AcademicCalendar>();
            for (int i = startRow; i < rows.Count; i++)
            {
                var r = rows[i];
                if (r.Length < 2) continue;

                string dateText = (r[0] ?? "").Trim();
                string title = (r[1] ?? "").Trim();
                if (string.IsNullOrWhiteSpace(dateText) || string.IsNullOrWhiteSpace(title))
                    continue;

                DateTime startDate, endDate;
                var rangeParts = Regex.Split(dateText, @"\s*(?:-|to|–|—)\s*", RegexOptions.IgnoreCase);
                if (rangeParts.Length >= 2)
                {
                    if (!TryParseSingleDate(rangeParts[0], baseYear, isFallSession, out startDate))
                        continue;
                    if (!TryParseSingleDate(rangeParts[1], baseYear, isFallSession, out endDate))
                        endDate = startDate;
                }
                else
                {
                    if (!TryParseSingleDate(dateText, baseYear, isFallSession, out startDate))
                        continue;
                    endDate = startDate;
                }

                if (endDate < startDate)
                    endDate = startDate;

                var (eventType, isHoliday) = ClassifyEvent(title);

                entries.Add(new AcademicCalendar
                {
                    session_name = sessionName,
                    title = title,
                    event_type = eventType,
                    start_date = startDate,
                    end_date = endDate,
                    is_holiday = isHoliday,
                    created_at = DateTime.Now
                });
            }

            if (entries.Count == 0)
                throw new InvalidOperationException("No valid calendar dates/events found in the uploaded file.");

            return (sessionName, entries);
        }

        public static DayStatusResult GetDayStatus(AppDbContext db, DateTime date)
        {
            EnsureTablesExist(db);
            DateTime target = date.Date;
            string actualDay = target.DayOfWeek.ToString();

            // 1. Admin DayScheduleOverride takes highest precedence
            var ov = db.DayScheduleOverrides
                .Where(o => o.target_date == target)
                .OrderByDescending(o => o.override_id)
                .FirstOrDefault();

            if (ov != null)
            {
                if (string.Equals(ov.action_type, "Holiday", StringComparison.OrdinalIgnoreCase))
                {
                    string reason = string.IsNullOrWhiteSpace(ov.reason) ? "University Holiday" : ov.reason;
                    return new DayStatusResult
                    {
                        Date = target.ToString("yyyy-MM-dd"),
                        ActualDayName = actualDay,
                        EffectiveDayName = null,
                        StatusType = "Holiday",
                        IsHoliday = true,
                        Title = reason,
                        Message = $"Holiday marked by Admin: {reason}"
                    };
                }

                if (string.Equals(ov.action_type, "DayOverride", StringComparison.OrdinalIgnoreCase) &&
                    !string.IsNullOrWhiteSpace(ov.follow_day))
                {
                    string follow = CultureInfo.InvariantCulture.TextInfo.ToTitleCase(ov.follow_day.Trim().ToLowerInvariant());
                    string msg = string.IsNullOrWhiteSpace(ov.reason)
                        ? $"Following {follow} timetable today."
                        : $"{ov.reason} (Following {follow} timetable)";
                    return new DayStatusResult
                    {
                        Date = target.ToString("yyyy-MM-dd"),
                        ActualDayName = actualDay,
                        EffectiveDayName = follow,
                        StatusType = "DayOverride",
                        IsHoliday = false,
                        Title = $"Following {follow} Timetable",
                        Message = msg
                    };
                }
            }

            // 2. Check AcademicCalendar events covering this date
            var events = db.AcademicCalendars
                .Where(c => c.start_date <= target && target <= c.end_date)
                .ToList();

            if (events.Count > 0)
            {
                // Priority: Holiday > Break > Exam > StudentsWeek
                var priorityOrder = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase)
                {
                    { "Holiday", 1 },
                    { "Break", 2 },
                    { "Exam", 3 },
                    { "StudentsWeek", 4 },
                    { "Semester", 5 }
                };

                var topEvent = events
                    .OrderBy(e => priorityOrder.ContainsKey(e.event_type) ? priorityOrder[e.event_type] : 99)
                    .First();

                if (topEvent.event_type == "Holiday" || topEvent.event_type == "Break" || topEvent.event_type == "Exam")
                {
                    return new DayStatusResult
                    {
                        Date = target.ToString("yyyy-MM-dd"),
                        ActualDayName = actualDay,
                        EffectiveDayName = null,
                        StatusType = topEvent.event_type,
                        IsHoliday = true,
                        Title = topEvent.title,
                        Message = topEvent.event_type == "Exam"
                            ? $"{topEvent.title} — Regular classes are suspended."
                            : $"{topEvent.title} — University is closed."
                    };
                }

                if (topEvent.event_type == "StudentsWeek")
                {
                    return new DayStatusResult
                    {
                        Date = target.ToString("yyyy-MM-dd"),
                        ActualDayName = actualDay,
                        EffectiveDayName = actualDay,
                        StatusType = "StudentsWeek",
                        IsHoliday = false,
                        Title = topEvent.title,
                        Message = $"{topEvent.title} is active."
                    };
                }
            }

            // 3. Normal working day
            return new DayStatusResult
            {
                Date = target.ToString("yyyy-MM-dd"),
                ActualDayName = actualDay,
                EffectiveDayName = actualDay,
                StatusType = "Normal",
                IsHoliday = false,
                Title = null,
                Message = null
            };
        }
    }
}
