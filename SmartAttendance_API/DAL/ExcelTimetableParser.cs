using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Xml.Linq;

namespace SmartAttendance_API.DAL
{
    public class ParsedTimetableSlot
    {
        public string SectionName { get; set; }
        public string CourseName { get; set; }
        public string Day { get; set; }
        public string Time { get; set; }
        public string Venue { get; set; }
        public string SessionName { get; set; }
        public string SlotMainTeacher { get; set; }
        public string SlotAssistantTeacher { get; set; }
    }

    public class SectionCourseTeacherPair
    {
        public string SectionName { get; set; }
        public string CourseName { get; set; }
        public string SeniorTeacher { get; set; }
        public string JuniorTeacher { get; set; }
    }

    public class TimetableParseResult
    {
        public string DetectedSessionName { get; set; }
        public List<ParsedTimetableSlot> Slots { get; set; } = new List<ParsedTimetableSlot>();
        public Dictionary<string, SectionCourseTeacherPair> SectionCourseTeachers { get; set; } =
            new Dictionary<string, SectionCourseTeacherPair>(StringComparer.OrdinalIgnoreCase);
        public HashSet<string> JuniorTeacherNames { get; set; } =
            new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        public HashSet<string> SeniorTeacherNames { get; set; } =
            new HashSet<string>(StringComparer.OrdinalIgnoreCase);
    }

    public static class ExcelTimetableParser
    {
        private static readonly HashSet<string> DayNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"
        };

        // Matches: CSC-101_PF (BCS-1A)_50 (Umer)_Lt2 or CSC-312_CC (BAI-7A)_50 (Dr. Ayesha,Amna)_Lab6
        private static readonly Regex ComplexCellRegex = new Regex(
            @"^\s*(?<course>.+?)\s*\((?<sections>[^)]+)\)\s*(?:_\d+\s*)?\((?<teachers>[^)]+)\)\s*_(?<venue>.+?)\s*$",
            RegexOptions.Compiled | RegexOptions.Singleline);

        // Matches Section-Block grid cell: Course (Teacher)_Venue or Course (Teacher1, Teacher2)_Venue
        private static readonly Regex SectionBlockCellRegex = new Regex(
            @"^\s*(?<course>.+?)\s*\((?<teachers>[^)]+)\)_(?<venue>[^_]+)\s*$",
            RegexOptions.Compiled | RegexOptions.Singleline);

        public static bool IsXlsx(byte[] fileData)
        {
            return fileData != null &&
                   fileData.Length >= 4 &&
                   fileData[0] == 0x50 &&
                   fileData[1] == 0x4B &&
                   fileData[2] == 0x03 &&
                   fileData[3] == 0x04;
        }

        public static string ExtractSessionFromFileName(string fileName, string fallback = "Fall 2026")
        {
            if (!string.IsNullOrWhiteSpace(fileName))
            {
                var m = Regex.Match(fileName, @"(Fall|Spring|Summer)\s*[-_]?\s*(20\d{2})", RegexOptions.IgnoreCase);
                if (m.Success)
                {
                    string season = char.ToUpper(m.Groups[1].Value[0]) + m.Groups[1].Value.Substring(1).ToLower();
                    return season + " " + m.Groups[2].Value;
                }
            }
            return fallback;
        }

        public static string NormalizeSectionName(string rawSec)
        {
            if (string.IsNullOrWhiteSpace(rawSec)) return "";
            string s = Regex.Replace(rawSec.Trim(), @"\s+", "");

            if (s.StartsWith("TimeTable:", StringComparison.OrdinalIgnoreCase))
            {
                s = s.Substring(10).Trim();
            }
            else if (s.StartsWith("Time Table:", StringComparison.OrdinalIgnoreCase))
            {
                s = s.Substring(11).Trim();
            }

            // BSCS(AI)-4A -> BSAI-4A
            var mAi = Regex.Match(s, @"^BSCS\(AI\)-(.+)$", RegexOptions.IgnoreCase);
            if (mAi.Success)
            {
                return "BSAI-" + mAi.Groups[1].Value.ToUpperInvariant();
            }

            // BSCS(GC)-1A -> BSCS-1A
            var mGc = Regex.Match(s, @"^BSCS\(GC\)-(.+)$", RegexOptions.IgnoreCase);
            if (mGc.Success)
            {
                return "BSCS-" + mGc.Groups[1].Value.ToUpperInvariant();
            }

            // ADP(CS,Web,AI)-1A or ADP-1A -> ADP-1A
            var mAdp = Regex.Match(s, @"^ADP(?:\([^)]+\))?-(.+)$", RegexOptions.IgnoreCase);
            if (mAdp.Success)
            {
                return "ADP-" + mAdp.Groups[1].Value.ToUpperInvariant();
            }

            // BBA(Hons)-1A -> BBA-1A
            var mBba = Regex.Match(s, @"^BBA(?:\([^)]+\))?-(.+)$", RegexOptions.IgnoreCase);
            if (mBba.Success)
            {
                return "BBA-" + mBba.Groups[1].Value.ToUpperInvariant();
            }

            // BET(I)-1A -> BETI-1A
            var mBet = Regex.Match(s, @"^BET(?:\((.+?)\))?-(.+)$", RegexOptions.IgnoreCase);
            if (mBet.Success)
            {
                string sub = mBet.Groups[1].Success ? mBet.Groups[1].Value.ToUpperInvariant() : "";
                return "BET" + sub + "-" + mBet.Groups[2].Value.ToUpperInvariant();
            }

            // BS(A&F)-1A -> BSA&F-1A
            var mAf = Regex.Match(s, @"^BS\(A&F\)-(.+)$", RegexOptions.IgnoreCase);
            if (mAf.Success)
            {
                return "BSA&F-" + mAf.Groups[1].Value.ToUpperInvariant();
            }

            // Convert BIIT timetable shorthand prefixes (BCS-1A -> BSCS-1A, BAI-4A -> BSAI-4A, BSE-3A -> BSSE-3A, BIT-7A -> BSIT-7A)
            var m = Regex.Match(s, @"^(BCS|BAI|BSE|BIT)-(.+)$", RegexOptions.IgnoreCase);
            if (m.Success)
            {
                string prefix = m.Groups[1].Value.ToUpperInvariant();
                string rest = m.Groups[2].Value.ToUpperInvariant();
                if (prefix == "BCS") return "BSCS-" + rest;
                if (prefix == "BAI") return "BSAI-" + rest;
                if (prefix == "BSE") return "BSSE-" + rest;
                if (prefix == "BIT") return "BSIT-" + rest;
            }

            // Standardize casing on BSCS-x, BSAI-x, BSSE-x, BSIT-x
            var m2 = Regex.Match(s, @"^(BSCS|BSAI|BSSE|BSIT)-(.+)$", RegexOptions.IgnoreCase);
            if (m2.Success)
            {
                return m2.Groups[1].Value.ToUpperInvariant() + "-" + m2.Groups[2].Value.ToUpperInvariant();
            }

            return s;
        }

        private static int GetColumnIndex(string cellReference)
        {
            if (string.IsNullOrEmpty(cellReference)) return 0;
            int colIndex = 0;
            foreach (char ch in cellReference)
            {
                if (char.IsLetter(ch))
                {
                    colIndex = colIndex * 26 + (char.ToUpperInvariant(ch) - 'A' + 1);
                }
                else
                {
                    break;
                }
            }
            return Math.Max(0, colIndex - 1);
        }

        private static string CleanCellText(string raw)
        {
            if (string.IsNullOrEmpty(raw)) return "";
            string cleaned = raw.Replace('\u00A0', ' ').Replace("\r", " ").Replace("\n", " ");
            return Regex.Replace(cleaned, @"\s+", " ").Trim();
        }

        public static List<Dictionary<int, string>> ReadWorksheetSparseRows(byte[] xlsxData)
        {
            var allRows = new List<Dictionary<int, string>>();
            XNamespace ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";

            using (var ms = new MemoryStream(xlsxData))
            using (var zip = new ZipArchive(ms, ZipArchiveMode.Read))
            {
                var sharedStrings = new List<string>();
                var ssEntry = zip.Entries.FirstOrDefault(e =>
                    e.FullName.Equals("xl/sharedStrings.xml", StringComparison.OrdinalIgnoreCase));

                if (ssEntry != null)
                {
                    using (var ssStream = ssEntry.Open())
                    {
                        var ssDoc = XDocument.Load(ssStream);
                        foreach (var si in ssDoc.Descendants(ns + "si"))
                        {
                            var runs = si.Elements(ns + "r").ToList();
                            if (runs.Count > 0)
                            {
                                var sb = new StringBuilder();
                                foreach (var r in runs)
                                {
                                    var tElem = r.Element(ns + "t");
                                    if (tElem != null) sb.Append(tElem.Value);
                                }
                                sharedStrings.Add(sb.ToString());
                            }
                            else
                            {
                                var tElem = si.Element(ns + "t");
                                sharedStrings.Add(tElem != null ? tElem.Value : "");
                            }
                        }
                    }
                }

                var sheetEntries = zip.Entries
                    .Where(e => e.FullName.StartsWith("xl/worksheets/sheet", StringComparison.OrdinalIgnoreCase) &&
                                e.FullName.EndsWith(".xml", StringComparison.OrdinalIgnoreCase))
                    .OrderBy(e => e.FullName, StringComparer.OrdinalIgnoreCase)
                    .ToList();

                foreach (var sheetEntry in sheetEntries)
                {
                    using (var shStream = sheetEntry.Open())
                    {
                        var shDoc = XDocument.Load(shStream);
                        foreach (var rowElem in shDoc.Descendants(ns + "row"))
                        {
                            var rowDict = new Dictionary<int, string>();
                            int nextFallbackCol = 0;

                            foreach (var cElem in rowElem.Elements(ns + "c"))
                            {
                                string cellRef = (string)cElem.Attribute("r");
                                int colIdx = !string.IsNullOrEmpty(cellRef) ? GetColumnIndex(cellRef) : nextFallbackCol;
                                nextFallbackCol = colIdx + 1;

                                string cellType = (string)cElem.Attribute("t");
                                string val = "";

                                if (cellType == "s")
                                {
                                    var vElem = cElem.Element(ns + "v");
                                    if (vElem != null && int.TryParse(vElem.Value, out int ssIdx) &&
                                        ssIdx >= 0 && ssIdx < sharedStrings.Count)
                                    {
                                        val = sharedStrings[ssIdx];
                                    }
                                }
                                else if (cellType == "inlineStr")
                                {
                                    var isElem = cElem.Element(ns + "is");
                                    if (isElem != null)
                                    {
                                        val = string.Concat(isElem.Descendants(ns + "t").Select(t => t.Value));
                                    }
                                }
                                else
                                {
                                    var vElem = cElem.Element(ns + "v");
                                    if (vElem != null) val = vElem.Value;
                                }

                                val = CleanCellText(val);
                                if (!string.IsNullOrEmpty(val))
                                {
                                    rowDict[colIdx] = val;
                                }
                            }

                            if (rowDict.Count > 0)
                            {
                                allRows.Add(rowDict);
                            }
                        }
                    }
                }
            }

            return allRows;
        }

        public static List<string[]> ReadTabularRows(byte[] fileData, Func<string, string[]> textLineSplitter)
        {
            var result = new List<string[]>();

            if (IsXlsx(fileData))
            {
                var sparseRows = ReadWorksheetSparseRows(fileData);
                foreach (var rowDict in sparseRows)
                {
                    int maxCol = rowDict.Keys.Max();
                    var arr = new string[maxCol + 1];
                    for (int i = 0; i <= maxCol; i++)
                    {
                        arr[i] = rowDict.TryGetValue(i, out string v) ? v : "";
                    }
                    result.Add(arr);
                }
                return result;
            }

            string content;
            if (fileData.Length >= 2 && fileData[0] == 0xFF && fileData[1] == 0xFE)
                content = Encoding.Unicode.GetString(fileData);
            else if (fileData.Length >= 3 && fileData[0] == 0xEF && fileData[1] == 0xBB && fileData[2] == 0xBF)
                content = Encoding.UTF8.GetString(fileData, 3, fileData.Length - 3);
            else
                content = Encoding.UTF8.GetString(fileData);

            var lines = content.Split(new[] { "\r\n", "\r", "\n" }, StringSplitOptions.RemoveEmptyEntries);
            foreach (var line in lines)
            {
                if (string.IsNullOrWhiteSpace(line)) continue;
                result.Add(textLineSplitter(line));
            }
            return result;
        }

        private static bool IsSectionBlockGrid(IEnumerable<Dictionary<int, string>> rows)
        {
            if (rows == null) return false;
            foreach (var row in rows.Take(50))
            {
                foreach (var kvp in row)
                {
                    if (kvp.Value != null &&
                        (kvp.Value.StartsWith("Time Table:", StringComparison.OrdinalIgnoreCase) ||
                         kvp.Value.StartsWith("TimeTable:", StringComparison.OrdinalIgnoreCase)))
                    {
                        return true;
                    }
                }
            }
            return false;
        }

        private static bool IsComplexGridTimetable(List<Dictionary<int, string>> sparseRows)
        {
            foreach (var row in sparseRows.Take(30))
            {
                if (row.TryGetValue(0, out string col0) && DayNames.Contains(col0))
                {
                    return true;
                }
                foreach (var kvp in row)
                {
                    if (kvp.Key > 0 && ComplexCellRegex.IsMatch(kvp.Value))
                    {
                        return true;
                    }
                }
            }
            return false;
        }

        public static TimetableParseResult ParseTimetable(byte[] fileData, string fileName, Func<string, string[]> csvLineSplitter)
        {
            var parseResult = new TimetableParseResult
            {
                DetectedSessionName = ExtractSessionFromFileName(fileName, "Fall 2026")
            };

            var deduplicatedSlots = new Dictionary<string, ParsedTimetableSlot>(StringComparer.OrdinalIgnoreCase);

            if (IsXlsx(fileData))
            {
                var sparseRows = ReadWorksheetSparseRows(fileData);
                if (IsSectionBlockGrid(sparseRows))
                {
                    ParseSectionBlockRows(sparseRows, parseResult, deduplicatedSlots);
                    FinalizeSectionCourseTeachers(parseResult, deduplicatedSlots.Values);
                    return parseResult;
                }

                if (IsComplexGridTimetable(sparseRows))
                {
                    ParseComplexMatrixRows(sparseRows, parseResult, deduplicatedSlots);
                    FinalizeSectionCourseTeachers(parseResult, deduplicatedSlots.Values);
                    return parseResult;
                }
            }

            // CSV or text format:
            var tabularRows = ReadTabularRows(fileData, csvLineSplitter);
            var sparseFromCsv = new List<Dictionary<int, string>>();
            foreach (var r in tabularRows)
            {
                var d = new Dictionary<int, string>();
                for (int i = 0; i < r.Length; i++)
                {
                    if (!string.IsNullOrWhiteSpace(r[i])) d[i] = CleanCellText(r[i]);
                }
                if (d.Count > 0) sparseFromCsv.Add(d);
            }

            if (IsSectionBlockGrid(sparseFromCsv))
            {
                ParseSectionBlockRows(sparseFromCsv, parseResult, deduplicatedSlots);
                FinalizeSectionCourseTeachers(parseResult, deduplicatedSlots.Values);
                return parseResult;
            }

            // Flat tabular (.xlsx or .csv) format: SectionName,CourseName,TeacherName,Day,Time,Venue[,SessionName]
            foreach (var parts in tabularRows.Skip(1))
            {
                if (parts == null || parts.Length < 6) continue;

                string secName = NormalizeSectionName(parts[0].Trim(' ', '\"'));
                string courseName = parts[1].Trim(' ', '\"');
                string teacherRaw = parts[2].Trim(' ', '\"');
                string day = parts[3].Trim(' ', '\"');
                string time = parts[4].Trim(' ', '\"');
                string venue = parts[5].Trim(' ', '\"');
                string sessionName = parts.Length > 6 && !string.IsNullOrWhiteSpace(parts[6])
                    ? parts[6].Trim(' ', '\"')
                    : parseResult.DetectedSessionName;

                if (string.IsNullOrWhiteSpace(secName) || string.IsNullOrWhiteSpace(courseName)) continue;

                parseResult.DetectedSessionName = sessionName;

                string mainT = teacherRaw;
                string asstT = null;
                if (teacherRaw.Contains("&") || teacherRaw.Contains(","))
                {
                    var tParts = teacherRaw.Split(new[] { '&', ',' }, StringSplitOptions.RemoveEmptyEntries);
                    if (tParts.Length >= 1) mainT = tParts[0].Trim();
                    if (tParts.Length >= 2) asstT = tParts[1].Trim();
                }

                if (!string.IsNullOrWhiteSpace(asstT))
                {
                    parseResult.SeniorTeacherNames.Add(mainT);
                    parseResult.JuniorTeacherNames.Add(asstT);
                }

                string slotKey = $"{secName}|{courseName}|{day}|{time}";
                deduplicatedSlots[slotKey] = new ParsedTimetableSlot
                {
                    SectionName = secName,
                    CourseName = courseName,
                    Day = day,
                    Time = time,
                    Venue = venue,
                    SessionName = sessionName,
                    SlotMainTeacher = mainT,
                    SlotAssistantTeacher = asstT
                };
            }

            FinalizeSectionCourseTeachers(parseResult, deduplicatedSlots.Values);
            return parseResult;
        }

        private static void ParseSectionBlockRows(
            IEnumerable<Dictionary<int, string>> rows,
            TimetableParseResult parseResult,
            Dictionary<string, ParsedTimetableSlot> deduplicatedSlots)
        {
            string currentSection = "";
            var currentDays = new Dictionary<int, string>();

            foreach (var row in rows)
            {
                if (row == null || row.Count == 0) continue;

                // Check for block header
                string blockHeader = null;
                foreach (var kvp in row)
                {
                    if (kvp.Value != null)
                    {
                        if (kvp.Value.StartsWith("Time Table:", StringComparison.OrdinalIgnoreCase))
                        {
                            blockHeader = kvp.Value.Substring(11).Trim();
                            break;
                        }
                        if (kvp.Value.StartsWith("TimeTable:", StringComparison.OrdinalIgnoreCase))
                        {
                            blockHeader = kvp.Value.Substring(10).Trim();
                            break;
                        }
                    }
                }

                if (blockHeader != null)
                {
                    currentSection = NormalizeSectionName(blockHeader);
                    currentDays.Clear();
                    continue;
                }

                if (string.IsNullOrWhiteSpace(currentSection)) continue;

                // Check for days header row (Monday, Tuesday, etc.)
                bool isDaysRow = false;
                foreach (var kvp in row)
                {
                    if (kvp.Value != null && DayNames.Contains(kvp.Value.Trim()))
                    {
                        isDaysRow = true;
                        break;
                    }
                }

                if (isDaysRow)
                {
                    currentDays.Clear();
                    foreach (var kvp in row)
                    {
                        if (kvp.Value != null && DayNames.Contains(kvp.Value.Trim()))
                        {
                            string dTrim = kvp.Value.Trim();
                            string dayName = char.ToUpperInvariant(dTrim[0]) + dTrim.Substring(1).ToLowerInvariant();
                            currentDays[kvp.Key] = dayName;
                        }
                    }
                    continue;
                }

                // Slot row: Check if column 0 (or first key <= 1) matches timeslot pattern
                string timeSlot = null;
                if (row.TryGetValue(0, out string col0) && Regex.IsMatch(col0, @"\d+\s*:\s*\d+"))
                {
                    timeSlot = col0;
                }
                else
                {
                    var timeEntry = row.FirstOrDefault(k => k.Key <= 1 && Regex.IsMatch(k.Value, @"\d+\s*:\s*\d+"));
                    if (!string.IsNullOrEmpty(timeEntry.Value))
                    {
                        timeSlot = timeEntry.Value;
                    }
                }

                if (string.IsNullOrWhiteSpace(timeSlot)) continue;

                timeSlot = CleanCellText(timeSlot);
                timeSlot = Regex.Replace(timeSlot, @"\s*-\s*", " - ");

                foreach (var kvp in row)
                {
                    if (!currentDays.TryGetValue(kvp.Key, out string day)) continue;

                    string cellText = kvp.Value;
                    if (string.IsNullOrWhiteSpace(cellText)) continue;

                    var m = SectionBlockCellRegex.Match(cellText);
                    if (!m.Success) continue;

                    string courseName = CleanCellText(m.Groups["course"].Value);
                    string teachersRaw = CleanCellText(m.Groups["teachers"].Value);
                    string venue = CleanCellText(m.Groups["venue"].Value);

                    if (string.IsNullOrWhiteSpace(courseName) || string.IsNullOrWhiteSpace(teachersRaw)) continue;

                    var tList = teachersRaw
                        .Split(new[] { ',', '&' }, StringSplitOptions.RemoveEmptyEntries)
                        .Select(CleanCellText)
                        .Where(t => !string.IsNullOrEmpty(t))
                        .ToList();

                    if (tList.Count == 0) continue;

                    string slotMain = tList[0];
                    string slotAsst = tList.Count >= 2 ? tList[1] : null;

                    if (!string.IsNullOrEmpty(slotAsst))
                    {
                        parseResult.SeniorTeacherNames.Add(slotMain);
                        parseResult.JuniorTeacherNames.Add(slotAsst);
                    }

                    string uniqueSlotKey = $"{currentSection}|{courseName}|{day}|{timeSlot}";
                    deduplicatedSlots[uniqueSlotKey] = new ParsedTimetableSlot
                    {
                        SectionName = currentSection,
                        CourseName = courseName,
                        Day = day,
                        Time = timeSlot,
                        Venue = venue,
                        SessionName = parseResult.DetectedSessionName,
                        SlotMainTeacher = slotMain,
                        SlotAssistantTeacher = slotAsst
                    };
                }
            }
        }

        private static void ParseComplexMatrixRows(
            List<Dictionary<int, string>> sparseRows,
            TimetableParseResult parseResult,
            Dictionary<string, ParsedTimetableSlot> deduplicatedSlots)
        {
            string currentDay = "";

            foreach (var row in sparseRows)
            {
                if (row.TryGetValue(0, out string colA))
                {
                    if (DayNames.Contains(colA))
                    {
                        // Standardize Day casing (e.g. Monday)
                        currentDay = char.ToUpperInvariant(colA[0]) + colA.Substring(1).ToLowerInvariant();
                        continue;
                    }
                }

                if (string.IsNullOrEmpty(currentDay)) continue;
                if (!row.TryGetValue(0, out string timeSlot) || !Regex.IsMatch(timeSlot, @"\d+\s*:\s*\d+")) continue;

                foreach (var kvp in row.OrderBy(k => k.Key))
                {
                    if (kvp.Key == 0) continue;
                    string cellText = kvp.Value;
                    if (string.IsNullOrWhiteSpace(cellText)) continue;

                    var m = ComplexCellRegex.Match(cellText);
                    if (!m.Success) continue;

                    string courseName = m.Groups["course"].Value.Trim();
                    string sectionsRaw = m.Groups["sections"].Value.Trim();
                    string teachersRaw = m.Groups["teachers"].Value.Trim();
                    string venue = m.Groups["venue"].Value.Trim();

                    var tList = teachersRaw
                        .Split(new[] { ',', '&' }, StringSplitOptions.RemoveEmptyEntries)
                        .Select(t => t.Trim())
                        .Where(t => !string.IsNullOrEmpty(t))
                        .ToList();

                    if (tList.Count == 0) continue;

                    string slotMain = tList[0];
                    string slotAsst = tList.Count >= 2 ? tList[1] : null;

                    if (!string.IsNullOrEmpty(slotAsst))
                    {
                        parseResult.SeniorTeacherNames.Add(slotMain);
                        parseResult.JuniorTeacherNames.Add(slotAsst);
                    }

                    var sections = sectionsRaw
                        .Split(new[] { ',' }, StringSplitOptions.RemoveEmptyEntries)
                        .Select(NormalizeSectionName)
                        .Where(s => !string.IsNullOrEmpty(s))
                        .Distinct(StringComparer.OrdinalIgnoreCase)
                        .ToList();

                    foreach (string secName in sections)
                    {
                        string uniqueSlotKey = $"{secName}|{courseName}|{currentDay}|{timeSlot}";
                        deduplicatedSlots[uniqueSlotKey] = new ParsedTimetableSlot
                        {
                            SectionName = secName,
                            CourseName = courseName,
                            Day = currentDay,
                            Time = timeSlot,
                            Venue = venue,
                            SessionName = parseResult.DetectedSessionName,
                            SlotMainTeacher = slotMain,
                            SlotAssistantTeacher = slotAsst
                        };
                    }
                }
            }
        }

        private static void FinalizeSectionCourseTeachers(
            TimetableParseResult parseResult,
            IEnumerable<ParsedTimetableSlot> slots)
        {
            var slotList = slots.ToList();
            parseResult.Slots = slotList;

            // Any teacher never seen as 2nd in a dual-teacher slot is a Senior Teacher
            foreach (var s in slotList)
            {
                if (!string.IsNullOrEmpty(s.SlotMainTeacher) &&
                    !parseResult.JuniorTeacherNames.Contains(s.SlotMainTeacher))
                {
                    parseResult.SeniorTeacherNames.Add(s.SlotMainTeacher);
                }
            }

            // Resolve course-level (SeniorTeacher, JuniorTeacher) per (SectionName + CourseName)
            var grouped = slotList.GroupBy(
                s => $"{s.SectionName}|{s.CourseName}",
                StringComparer.OrdinalIgnoreCase);

            foreach (var grp in grouped)
            {
                var first = grp.First();
                string senior = null;
                string junior = null;

                // 1. Prefer explicit dual-teacher slot (Senior, Junior) if present
                var dualSlot = grp.FirstOrDefault(x => !string.IsNullOrEmpty(x.SlotAssistantTeacher));
                if (dualSlot != null)
                {
                    senior = dualSlot.SlotMainTeacher;
                    junior = dualSlot.SlotAssistantTeacher;
                }
                else
                {
                    // 2. Otherwise inspect distinct solo teachers across the week's lecture & lab slots
                    var distinctMain = grp
                        .Select(x => x.SlotMainTeacher)
                        .Where(t => !string.IsNullOrEmpty(t))
                        .Distinct(StringComparer.OrdinalIgnoreCase)
                        .ToList();

                    if (distinctMain.Count == 1)
                    {
                        senior = distinctMain[0];
                    }
                    else if (distinctMain.Count >= 2)
                    {
                        senior = distinctMain.FirstOrDefault(t => !parseResult.JuniorTeacherNames.Contains(t))
                                 ?? distinctMain[0];
                        junior = distinctMain.FirstOrDefault(t =>
                                     !t.Equals(senior, StringComparison.OrdinalIgnoreCase) &&
                                     parseResult.JuniorTeacherNames.Contains(t))
                                 ?? distinctMain.FirstOrDefault(t =>
                                     !t.Equals(senior, StringComparison.OrdinalIgnoreCase));
                    }
                }

                parseResult.SectionCourseTeachers[grp.Key] = new SectionCourseTeacherPair
                {
                    SectionName = first.SectionName,
                    CourseName = first.CourseName,
                    SeniorTeacher = senior ?? "Faculty Member",
                    JuniorTeacher = junior
                };
            }
        }
    }
}

