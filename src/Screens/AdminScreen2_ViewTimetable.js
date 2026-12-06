import React, { useState, useEffect } from "react";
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
  ActivityIndicator,
  Alert,
} from "react-native";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import { fetchApi } from "../services/api";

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
// Sample data for dropdowns
// ─────────────────────────────────────────
const SEMESTERS = ["Semester 1", "Semester 2", "Semester 3", "Semester 4",
  "Semester 5", "Semester 6", "Semester 7", "Semester 8"];

// ─────────────────────────────────────────
// ─────────────────────────────────────────
// Menu dropdown items
// ─────────────────────────────────────────
const MENU_ITEMS = [
  { title: "Import Data", icon: "upload", screen: "AdminScreen1" },
  { title: "View Timetable", icon: "calendar-blank-outline", screen: "AdminScreen2_ViewTimetable" },
  { title: "View Attendance", icon: "chart-bar", screen: "AdminScreen3_ViewAttendance" },
  { title: "Delete Data", icon: "delete-outline", screen: "AdminScreen4_DeleteData", color: "#fcfbfbff" },
  { title: "Logout", icon: "logout", screen: "Login", color: "#fbf7f7ff" },
];

// ─────────────────────────────────────────
// Helper: MCIcon shorthand
// ─────────────────────────────────────────
const MCIcon = ({ name, size, color, style }) => (
  <MaterialCommunityIcons name={name} size={size} color={color} style={style} />
);

// ─────────────────────────────────────────
// Reusable Dropdown Picker
// Shows a label, a tappable row that opens a list of options below it.
// ─────────────────────────────────────────
const DropdownPicker = ({ label, placeholder, options, value, onChange, disabled }) => {
  const [open, setOpen] = useState(false);

  // If disabled (e.g. "Select semester first"), show grayed out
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

      {/* Trigger row */}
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
          <ScrollView style={{ maxHeight: 220 }} nestedScrollEnabled>
            {options.length === 0 ? (
              <View style={styles.optionItem}>
                <Text style={[styles.optionText, { color: GRAY_TEXT }]}>No options available</Text>
              </View>
            ) : (
              options.map((option, index) => (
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
              ))
            )}
          </ScrollView>
        </View>
      )}
    </View>
  );
};

// ─────────────────────────────────────────
// Main Screen
// ─────────────────────────────────────────
const AdminScreen2_ViewTimetable = ({ navigation }) => {
  const [menuOpen, setMenuOpen] = useState(false);

  // "teacher" or "section" tab
  const [activeTab, setActiveTab] = useState("teacher");

  // Teacher tab state
  const [teachersData, setTeachersData] = useState([]); // [{ Tid, Name, Role }]
  const [selectedTeacher, setSelectedTeacher] = useState(null);

  // Section tab state
  const [sessionsList, setSessionsList] = useState([]);
  const [sectionsList, setSectionsList] = useState([]);
  const [selectedSession, setSelectedSession] = useState(null);
  const [selectedSemester, setSelectedSemester] = useState(null);
  const [selectedSection, setSelectedSection] = useState(null);

  // Timetable results
  const [timetableSlots, setTimetableSlots] = useState([]);
  const [loadingTimetable, setLoadingTimetable] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  // Section dropdown is only enabled after a semester is chosen
  const sectionEnabled = selectedSemester !== null;

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (selectedSemester) {
      loadSections(selectedSession, selectedSemester);
    } else {
      setSectionsList([]);
    }
  }, [selectedSession, selectedSemester]);

  const loadInitialData = async () => {
    try {
      const [tRes, sRes] = await Promise.all([
        fetchApi("/api/admin/teachers"),
        fetchApi("/api/sessions"),
      ]);
      if (Array.isArray(tRes)) {
        setTeachersData(tRes);
      }
      if (Array.isArray(sRes)) {
        setSessionsList(sRes.map(s => s.SessionName || s.session_name).filter(Boolean));
      }
    } catch (err) {
      console.log("Failed to load timetable filters:", err);
    }
  };

  const loadSections = async (sess, sem) => {
    try {
      const params = [];
      if (sess) params.push(`sessionName=${encodeURIComponent(sess)}`);
      if (sem) params.push(`semester=${encodeURIComponent(sem)}`);
      const url = `/api/admin/sections${params.length ? "?" + params.join("&") : ""}`;
      const res = await fetchApi(url);
      if (Array.isArray(res)) {
        setSectionsList(res);
      }
    } catch (err) {
      console.log("Failed to load sections:", err);
    }
  };

  const handleViewTimetable = async () => {
    try {
      const params = [];
      if (activeTab === "teacher") {
        if (!selectedTeacher) {
          Alert.alert("Select Teacher", "Please select a teacher first.");
          return;
        }
        const match = teachersData.find(t => t.Name === selectedTeacher);
        if (match?.Tid) params.push(`teacherId=${match.Tid}`);
      } else {
        if (!selectedSection) {
          Alert.alert("Select Section", "Please select a section first.");
          return;
        }
        params.push(`sectionName=${encodeURIComponent(selectedSection)}`);
        if (selectedSession) params.push(`sessionName=${encodeURIComponent(selectedSession)}`);
      }

      setLoadingTimetable(true);
      setHasSearched(true);
      const res = await fetchApi(`/api/admin/timetable?${params.join("&")}`);
      setTimetableSlots(Array.isArray(res) ? res : []);
    } catch (err) {
      Alert.alert("Error", err.message || "Failed to load timetable.");
    } finally {
      setLoadingTimetable(false);
    }
  };

  // Group slots by Day
  const groupedByDay = timetableSlots.reduce((acc, slot) => {
    const day = slot.Day || "Other";
    if (!acc[day]) acc[day] = [];
    acc[day].push(slot);
    return acc;
  }, {});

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
                onPress={() => navigation.navigate("AdminNotificationScreen")}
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
            <Text style={styles.sectionTitle}>View Timetable</Text>

            {/* ── Tab Toggle ── */}
            <View style={styles.tabRow}>
              <TouchableOpacity
                style={[styles.tabButton, activeTab === "teacher" && styles.tabButtonActive]}
                onPress={() => setActiveTab("teacher")}
              >
                <Text style={[styles.tabText, activeTab === "teacher" && styles.tabTextActive]}>
                  Teacher{"\n"}Timetable
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.tabButton, activeTab === "section" && styles.tabButtonActive]}
                onPress={() => setActiveTab("section")}
              >
                <Text style={[styles.tabText, activeTab === "section" && styles.tabTextActive]}>
                  Section{"\n"}Timetable
                </Text>
              </TouchableOpacity>
            </View>

            {/* ── Content Box ── */}
            <View style={styles.contentBox}>

              {/* ── TEACHER TAB ── */}
              {activeTab === "teacher" && (
                <>
                  <DropdownPicker
                    label="Select Teacher"
                    placeholder="Choose a teacher"
                    options={teachersData.map(t => t.Name)}
                    value={selectedTeacher}
                    onChange={setSelectedTeacher}
                  />
                </>
              )}

              {/* ── SECTION TAB ── */}
              {activeTab === "section" && (
                <>
                  <DropdownPicker
                    label="Select Session"
                    placeholder="Choose a session"
                    options={sessionsList}
                    value={selectedSession}
                    onChange={(val) => {
                      setSelectedSession(val);
                      setSelectedSection(null);
                    }}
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
                    options={sectionsList}
                    value={selectedSection}
                    onChange={setSelectedSection}
                    disabled={!sectionEnabled}
                  />
                </>
              )}

              {/* ── View Timetable Button ── */}
              <TouchableOpacity style={styles.viewButton} onPress={handleViewTimetable}>
                <MCIcon name="eye-outline" size={18} color={WHITE} style={{ marginRight: 8 }} />
                <Text style={styles.viewButtonText}>View Timetable</Text>
              </TouchableOpacity>

            </View>

            {/* ── TIMETABLE RESULTS ── */}
            {loadingTimetable && (
              <View style={{ paddingVertical: 24, alignItems: "center" }}>
                <ActivityIndicator size="large" color={GREEN_MID} />
                <Text style={{ marginTop: 8, color: GRAY_TEXT }}>Loading timetable...</Text>
              </View>
            )}

            {!loadingTimetable && hasSearched && timetableSlots.length === 0 && (
              <View style={styles.emptyBox}>
                <MCIcon name="calendar-remove-outline" size={32} color={GRAY_TEXT} />
                <Text style={styles.emptyText}>No timetable slots found for the selected filter.</Text>
              </View>
            )}

            {!loadingTimetable && Object.keys(groupedByDay).length > 0 && (
              <View style={{ marginTop: 18 }}>
                {Object.entries(groupedByDay).map(([day, slots]) => (
                  <View key={day} style={styles.dayGroup}>
                    <View style={styles.dayHeader}>
                      <MCIcon name="calendar-today" size={16} color={WHITE} style={{ marginRight: 6 }} />
                      <Text style={styles.dayHeaderText}>{day}</Text>
                    </View>
                    {slots.map((slot, idx) => (
                      <View key={slot.Id || idx} style={styles.slotCard}>
                        <View style={styles.slotTopRow}>
                          <Text style={styles.slotTime}>{slot.Time}</Text>
                          <View style={styles.venueBadge}>
                            <Text style={styles.venueText}>{slot.Venue || "N/A"}</Text>
                          </View>
                        </View>
                        <Text style={styles.slotCourse}>{slot.Course}</Text>
                        <Text style={styles.slotMeta}>
                          {activeTab === "teacher" ? `Section: ${slot.Section}` : `Teacher: ${slot.Teacher}`}
                          {slot.SessionName && slot.SessionName !== "N/A" ? `  •  ${slot.SessionName}` : ""}
                        </Text>
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            )}

          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default AdminScreen2_ViewTimetable;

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
    width: 60,
    height: 60,
    borderRadius: 30,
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

  // ── Tab toggle row ──
  tabRow: {
    flexDirection: "row",
    backgroundColor: "#f3f4f6",
    borderRadius: 30,
    padding: 4,
    marginBottom: 16,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 26,
    alignItems: "center",
  },
  tabButtonActive: {
    backgroundColor: GREEN_MID,
  },
  tabText: {
    fontSize: 14,
    fontWeight: "600",
    color: "black",
    textAlign: "center",
    lineHeight: 20,
  },
  tabTextActive: {
    color: WHITE,
  },

  // ── Content box (light green bg, rounded border) ──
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
    fontSize: 15,
    color: "black",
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
    fontSize: 15,
    color: "black",
  },
  dropdownValue: {
    fontSize: 14,
    color: BLACK_TEXT,
    fontWeight: "500",
  },

  // Options list that appears below the trigger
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

  // ── View Timetable button ──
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

  // ── Timetable Results ──
  emptyBox: {
    marginTop: 18,
    padding: 20,
    backgroundColor: "#f9fafb",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    alignItems: "center",
  },
  emptyText: {
    marginTop: 8,
    color: GRAY_TEXT,
    fontSize: 14,
    textAlign: "center",
  },
  dayGroup: {
    marginBottom: 16,
  },
  dayHeader: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: GREEN_MID,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginBottom: 8,
  },
  dayHeaderText: {
    color: WHITE,
    fontSize: 14,
    fontWeight: "700",
  },
  slotCard: {
    backgroundColor: "#f0fdf4",
    borderWidth: 1,
    borderColor: "#bbf7d0",
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  slotTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  slotTime: {
    fontSize: 13,
    fontWeight: "700",
    color: GREEN_DARK,
  },
  venueBadge: {
    backgroundColor: "#dcfce7",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  venueText: {
    fontSize: 12,
    fontWeight: "600",
    color: GREEN_DARK,
  },
  slotCourse: {
    fontSize: 15,
    fontWeight: "700",
    color: BLACK_TEXT,
    marginBottom: 2,
  },
  slotMeta: {
    fontSize: 13,
    color: GRAY_TEXT,
  },
});