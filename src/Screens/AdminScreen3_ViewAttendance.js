import React, { useState, useEffect } from "react";
import { fetchApi } from '../services/api';
import {
  SafeAreaView,
  Text,
  View,
  TouchableOpacity,
  StyleSheet,
  Image,
  StatusBar,
  ScrollView,
  Pressable,
} from "react-native";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";

// ─────────────────────────────────────────
// Color constants
// ─────────────────────────────────────────
const GREEN_DARK = "#176734";
const GREEN_MID = "#0e7245";
const GREEN_CARD = "#1c7a3e";
const WHITE = "#ffffff";
const GRAY_TEXT = "#6b7280";
const BLACK_TEXT = "#111827";

// ─────────────────────────────────────────
// Sample attendance overview data
// ─────────────────────────────────────────
const ATTENDANCE_OVERVIEW = [
  { id: "1", name: "Ahmed Hassan", roll: "FA21-BSCS-001", percent: 85 },
  { id: "2", name: "Fatima Khan", roll: "FA21-BSCS-002", percent: 92 },
  { id: "3", name: "Ali Raza", roll: "FA21-BSCS-003", percent: 78 },
  { id: "4", name: "Sara Ahmed", roll: "FA21-BSCS-004", percent: 88 },
];

// ─────────────────────────────────────────
// Sample dropdown data
// ─────────────────────────────────────────
const DEFAULT_SESSIONS = ["Fall 2024", "Spring 2025", "Fall 2025", "Spring 2026"];
const SEMESTERS = ["Semester 1", "Semester 2", "Semester 3", "Semester 4",
  "Semester 5", "Semester 6", "Semester 7", "Semester 8"];
const SECTIONS = ["BSCS-5A", "BSCS-5B", "BSCS-3A", "BSCS-3B"];
const COURSES = ["Data Structures", "Web Engineering", "Machine Learning",
  "Database Systems", "Operating Systems"];

// ─────────────────────────────────────────
// ─────────────────────────────────────────
// Menu items
// ─────────────────────────────────────────
const MENU_ITEMS = [
  { title: "Import Data", icon: "upload", screen: "AdminScreen1" },
  { title: "View Timetable", icon: "calendar-blank-outline", screen: "AdminScreen2_ViewTimetable" },
  { title: "View Attendance", icon: "chart-bar", screen: "AdminScreen3_ViewAttendance" },
  { title: "Delete Data", icon: "delete-outline", screen: "AdminScreen4_DeleteData", color: "#f9f5f5ff" },
  { title: "Logout", icon: "logout", screen: "Login", color: "#fdfafaff" },
];

// ─────────────────────────────────────────
// MCIcon shorthand
// ─────────────────────────────────────────
const MCIcon = ({ name, size, color, style }) => (
  <MaterialCommunityIcons name={name} size={size} color={color} style={style} />
);

// ─────────────────────────────────────────
// Reusable Dropdown Picker
// ─────────────────────────────────────────
const DropdownPicker = ({ label, placeholder, options, value, onChange, disabled }) => {
  const [open, setOpen] = useState(false);

  // Disabled state — grayed out, not tappable
  if (disabled) {
    return (
      <View style={styles.dropdownWrap}>
        <Text style={styles.dropdownLabel}>{label}</Text>
        <View style={[styles.dropdownTrigger, styles.dropdownDisabled]}>
          <Text style={styles.dropdownPlaceholder}>{placeholder}</Text>
          <MCIcon name="chevron-down" size={20} color={GRAY_TEXT} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.dropdownWrap, open && { zIndex: 100 }]}>
      <Text style={styles.dropdownLabel}>{label}</Text>

      {/* Tappable trigger row */}
      <TouchableOpacity
        style={styles.dropdownTrigger}
        onPress={() => setOpen(!open)}
        activeOpacity={0.8}
      >
        <Text style={value ? styles.dropdownValue : styles.dropdownPlaceholder}>
          {value || placeholder}
        </Text>
        <MCIcon name={open ? "chevron-up" : "chevron-down"} size={20} color={GRAY_TEXT} />
      </TouchableOpacity>

      {/* Options list */}
      {open && (
        <View style={styles.optionsList}>
          {options.map((option, index) => (
            <TouchableOpacity
              key={index}
              style={styles.optionItem}
              onPress={() => {
                onChange(option);
                setOpen(false);
              }}
            >
              <Text style={styles.optionText}>{option}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
};

// ─────────────────────────────────────────
// Main Screen
// ─────────────────────────────────────────
const AdminScreen3_ViewAttendance = ({ navigation }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [sessionsList, setSessionsList] = useState(DEFAULT_SESSIONS);
  const [coursesList, setCoursesList] = useState(COURSES);

  // Dropdown selections
  const [selectedSession, setSelectedSession] = useState(null);
  const [selectedSemester, setSelectedSemester] = useState(null);
  const [selectedSection, setSelectedSection] = useState(null);
  const [selectedCourse, setSelectedCourse] = useState(null);

  useEffect(() => {
    fetchSessions();
    fetchCourses();
  }, []);

  const fetchSessions = async () => {
    try {
      const res = await fetchApi('/api/sessions');
      if (Array.isArray(res) && res.length > 0) {
        setSessionsList(res.map(s => s.SessionName || s.session_name));
      }
    } catch (err) {
      console.log("Error fetching sessions:", err);
    }
  };

  const fetchCourses = async () => {
    try {
      const res = await fetchApi('/api/courses');
      if (Array.isArray(res) && res.length > 0) {
        const names = res.map(c => c.course_name).filter(Boolean);
        if (names.length > 0) setCoursesList(names);
      }
    } catch (err) {
      console.log("Error fetching courses:", err);
    }
  };

  // Section is only enabled after a semester is chosen
  const sectionEnabled = selectedSemester !== null;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <ScrollView>
        <View style={styles.overlay}>

          {/* ── HEADER ── */}
          <View style={styles.headerContainer}>
            <View style={styles.logoWrapper}>
              <Image
                source={require("../assets/images/logo_biit.png")}
                style={styles.logo}
              />
              <View style={styles.textContainer}>
                <Text style={styles.instituteName}>
                  Barani Institute Of Information Technology
                </Text>
                <Text style={styles.attendancePortal}>Attendance Portal</Text>
              </View>

              {/* Bell Icon */}
              <TouchableOpacity
                style={{ padding: 8, backgroundColor: "rgba(255,255,255,0.2)", borderRadius: 20 }}
                onPress={() => navigation.navigate("AdminScreen4_DeleteData")}
              >
                <MCIcon name="bell-outline" size={24} color={WHITE} />
              </TouchableOpacity>
            </View>
          </View>

          {/* ── WHITE CARD ── */}
          <View style={styles.card}>

            {/* ── Menu Button ── */}
            <View style={styles.menuSection}>
              <TouchableOpacity
                style={styles.menuButton}
                onPress={() => setMenuOpen(!menuOpen)}
              >
                <MCIcon name="menu" size={20} color={WHITE} style={{ marginRight: 6 }} />
                <Text style={styles.menuButtonText}>Menu</Text>
              </TouchableOpacity>

              {/* Dropdown */}
              {menuOpen && (
                <View style={styles.menuDropdown}>
                  {MENU_ITEMS.map((item, index) => (
                    <Pressable
                      key={index}
                      style={({ pressed }) => [
                        styles.menuItem,
                        pressed && styles.menuItemPressed,
                      ]}
                      onPress={() => {
                        setMenuOpen(false);
                        if (item.title === "Logout") {
                          navigation.reset({ index: 0, routes: [{ name: "Login" }] });
                        } else if (item.screen) {
                          navigation.navigate(item.screen);
                        }
                      }}
                    >
                      <MCIcon name={item.icon} size={20} color={item.color || WHITE} style={{ marginRight: 12 }} />
                      <Text style={[styles.menuItemText, item.color && { color: item.color }]}>{item.title}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>

            {/* ── Page Title ── */}
            <Text style={styles.pageTitle}>Admin Dashboard</Text>
            <Text style={styles.sectionTitle}>View Student Attendance</Text>

            {/* ── Content Box with dropdowns ── */}
            <View style={styles.contentBox}>

              <DropdownPicker
                label="Select Session"
                placeholder="Choose a session"
                options={sessionsList}
                value={selectedSession}
                onChange={setSelectedSession}
              />

              <DropdownPicker
                label="Select Semester"
                placeholder="Choose a semester"
                options={SEMESTERS}
                value={selectedSemester}
                onChange={(val) => {
                  setSelectedSemester(val);
                  setSelectedSection(null); // reset section when semester changes
                }}
              />

              <DropdownPicker
                label="Select Section"
                placeholder={sectionEnabled ? "Choose a section" : "Select semester first"}
                options={SECTIONS}
                value={selectedSection}
                onChange={setSelectedSection}
                disabled={!sectionEnabled}
              />

              <DropdownPicker
                label="Select Course"
                placeholder="Choose a course"
                options={coursesList}
                value={selectedCourse}
                onChange={setSelectedCourse}
              />

              {/* ── View Attendance Records Button ── */}
              <TouchableOpacity style={styles.viewButton}>
                <MCIcon name="eye-outline" size={18} color={WHITE} style={{ marginRight: 8 }} />
                <Text style={styles.viewButtonText}>View Attendance Records</Text>
              </TouchableOpacity>

            </View>

            {/* ── Attendance Overview Card ── */}
            <View style={styles.overviewCard}>

              {/* Card title */}
              <Text style={styles.overviewTitle}>Attendance Overview</Text>

              {/* One row per student */}
              {ATTENDANCE_OVERVIEW.map((student) => (
                <View key={student.id} style={styles.overviewRow}>

                  {/* Name + Roll */}
                  <View>
                    <Text style={styles.overviewName}>{student.name}</Text>
                    <Text style={styles.overviewRoll}>{student.roll}</Text>
                  </View>

                  {/* Percentage badge */}
                  <View style={styles.percentBadge}>
                    <Text style={styles.percentBadgeText}>{student.percent}%</Text>
                  </View>

                </View>
              ))}

            </View>

          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default AdminScreen3_ViewAttendance;

// ─────────────────────────────────────────
// Styles
// ─────────────────────────────────────────
const styles = StyleSheet.create({

  // ── Screen ──
  container: {
    flex: 1,
    backgroundColor: GREEN_DARK,
  },
  overlay: {
    flex: 1,
    paddingHorizontal: 15,
    paddingTop: 50,
    backgroundColor: GREEN_DARK,
  },

  // ── Header ──
  headerContainer: {
    width: "100%",
    marginBottom: 35,
    backgroundColor: GREEN_CARD,
    borderRadius: 15,
    overflow: "hidden",
  },
  logoWrapper: {
    flexDirection: "row",
    alignItems: "center",
    padding: 15,
    paddingLeft: 25,
  },
  logo: {
    width: 56,
    height: 56,
    borderRadius: 28,
    overflow: "hidden",
    marginRight: 8,
  },
  textContainer: { flex: 1 },
  instituteName: {
    fontSize: 16,
    fontWeight: "bold",
    color: WHITE,
  },
  attendancePortal: {
    fontSize: 14,
    color: WHITE,
    fontWeight: "bold",
  },

  // ── White card ──
  card: {
    width: "100%",
    backgroundColor: WHITE,
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingBottom: 30,
    paddingTop: 20,
    alignSelf: "center",
  },

  // ── Menu ──
  menuSection: {
    marginBottom: 18,
    zIndex: 20,
  },
  menuButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: GREEN_MID,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 25,
    alignSelf: "flex-start",
  },
  menuButtonText: {
    color: WHITE,
    fontSize: 15,
    fontWeight: "600",
  },
  menuDropdown: {
    backgroundColor: "#2a8c4a",
    borderRadius: 10,
    marginTop: 6,
    paddingVertical: 6,
    elevation: 6,
    width: "100%",
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  menuItemPressed: { backgroundColor: GREEN_CARD },
  menuItemText: { color: WHITE, fontSize: 15 },

  // ── Titles ──
  pageTitle: {
    fontSize: 26,
    fontWeight: "bold",
    color: GREEN_MID,
    marginBottom: 6,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: BLACK_TEXT,
    marginBottom: 16,
  },

  // ── Content box ──
  contentBox: {
    backgroundColor: "#f0faf4",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#c3ddc9",
    padding: 16,
    zIndex: 10,
  },

  // ── Dropdown picker ──
  dropdownWrap: {
    marginBottom: 14,
  },
  dropdownLabel: {
    fontSize: 13,
    color: BLACK_TEXT,
    marginBottom: 6,
    fontWeight: "500",
  },
  dropdownTrigger: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: WHITE,
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  dropdownDisabled: {
    backgroundColor: "#f3f4f6",
  },
  dropdownPlaceholder: {
    fontSize: 14,
    color: BLACK_TEXT,
  },
  dropdownValue: {
    fontSize: 14,
    color: BLACK_TEXT,
    fontWeight: "500",
  },

  // Options list
  optionsList: {
    backgroundColor: WHITE,
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    marginTop: 4,
    elevation: 4,
  },
  optionItem: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  optionText: {
    fontSize: 14,
    color: BLACK_TEXT,
  },

  // ── Attendance Overview card ──
  overviewCard: {
    backgroundColor: WHITE,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#c3ddc9",
    padding: 16,
    marginTop: 16,
  },
  overviewTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: BLACK_TEXT,
    marginBottom: 12,
  },

  // One student row
  overviewRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  overviewName: {
    fontSize: 15,
    fontWeight: "600",
    color: BLACK_TEXT,
  },
  overviewRoll: {
    fontSize: 12,
    color: GRAY_TEXT,
    marginTop: 2,
  },

  // Green percentage badge
  percentBadge: {
    backgroundColor: GREEN_MID,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  percentBadgeText: {
    color: WHITE,
    fontSize: 15,
    fontWeight: "700",
  },

  // ── View button ──
  viewButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: GREEN_MID,
    borderRadius: 10,
    paddingVertical: 13,
    marginTop: 6,
  },
  viewButtonText: {
    color: WHITE,
    fontSize: 15,
    fontWeight: "700",
  },
});