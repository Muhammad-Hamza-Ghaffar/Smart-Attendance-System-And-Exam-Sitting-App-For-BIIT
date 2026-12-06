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
  TextInput,
  ActivityIndicator,
  Alert,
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
// Dropdown data defaults
// ─────────────────────────────────────────
const SEMESTERS = ["Semester 1", "Semester 2", "Semester 3", "Semester 4",
  "Semester 5", "Semester 6", "Semester 7", "Semester 8"];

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
const AdminScreen3_ViewAttendance = ({ navigation }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [sessionsList, setSessionsList] = useState([]);
  const [sectionsList, setSectionsList] = useState([]);
  const [coursesList, setCoursesList] = useState([]);

  // Dropdown selections
  const [selectedSession, setSelectedSession] = useState(null);
  const [selectedSemester, setSelectedSemester] = useState(null);
  const [selectedSection, setSelectedSection] = useState(null);
  const [selectedCourse, setSelectedCourse] = useState(null);

  // Required Attendance Threshold State
  const [minPercentage, setMinPercentage] = useState(75);
  const [thresholdInput, setThresholdInput] = useState("75");
  const [savingThreshold, setSavingThreshold] = useState(false);

  // Attendance Overview State
  const [studentsList, setStudentsList] = useState([]);
  const [loadingAttendance, setLoadingAttendance] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  useEffect(() => {
    fetchThreshold();
    fetchFilters();
  }, []);

  useEffect(() => {
    fetchFilters(selectedSession, selectedSemester, selectedSection);
  }, [selectedSession, selectedSemester, selectedSection]);

  const fetchThreshold = async () => {
    try {
      const res = await fetchApi('/api/settings/attendance-threshold');
      if (res && typeof res.minPercentage === 'number') {
        setMinPercentage(res.minPercentage);
        setThresholdInput(String(res.minPercentage));
      }
    } catch (err) {
      console.log("Error fetching attendance threshold:", err);
    }
  };

  const handleSaveThreshold = async () => {
    const parsed = parseInt(thresholdInput, 10);
    if (isNaN(parsed) || parsed < 1 || parsed > 100) {
      Alert.alert("Invalid Percentage", "Please enter a whole number between 1 and 100.");
      return;
    }
    try {
      setSavingThreshold(true);
      const res = await fetchApi('/api/admin/settings/attendance-threshold', {
        method: 'POST',
        body: JSON.stringify({ minPercentage: parsed }),
      });
      const updatedPct = res?.minPercentage ?? parsed;
      setMinPercentage(updatedPct);
      setThresholdInput(String(updatedPct));
      // Re-evaluate currently displayed students against the new threshold
      setStudentsList(prev => prev.map(st => ({
        ...st,
        isBelowThreshold: st.percent < updatedPct,
      })));
      Alert.alert("Updated", `Mandatory attendance percentage set to ${updatedPct}%.`);
    } catch (err) {
      Alert.alert("Error", err.message || "Failed to update percentage.");
    } finally {
      setSavingThreshold(false);
    }
  };

  const fetchFilters = async (sess = null, sem = null, sec = null) => {
    try {
      const params = [];
      if (sess) params.push(`sessionName=${encodeURIComponent(sess)}`);
      if (sem) params.push(`semester=${encodeURIComponent(sem)}`);
      if (sec) params.push(`sectionName=${encodeURIComponent(sec)}`);
      const url = `/api/admin/attendance/filters${params.length ? '?' + params.join('&') : ''}`;
      const res = await fetchApi(url);
      if (res) {
        if (Array.isArray(res.sessions)) setSessionsList(res.sessions);
        if (Array.isArray(res.sections)) setSectionsList(res.sections);
        if (Array.isArray(res.courses)) setCoursesList(res.courses);
      }
    } catch (err) {
      console.log("Error fetching attendance filters:", err);
    }
  };

  const handleViewAttendance = async () => {
    try {
      const params = [];
      if (selectedSession) params.push(`sessionName=${encodeURIComponent(selectedSession)}`);
      if (selectedSemester) params.push(`semester=${encodeURIComponent(selectedSemester)}`);
      if (selectedSection) params.push(`sectionName=${encodeURIComponent(selectedSection)}`);
      if (selectedCourse) params.push(`courseName=${encodeURIComponent(selectedCourse)}`);

      setLoadingAttendance(true);
      setHasSearched(true);
      const url = `/api/admin/attendance/overview${params.length ? '?' + params.join('&') : ''}`;
      const res = await fetchApi(url);
      if (res) {
        if (typeof res.minPercentage === 'number') {
          setMinPercentage(res.minPercentage);
          setThresholdInput(String(res.minPercentage));
        }
        setStudentsList(Array.isArray(res.students) ? res.students : []);
      } else {
        setStudentsList([]);
      }
    } catch (err) {
      Alert.alert("Error", err.message || "Failed to load attendance records.");
    } finally {
      setLoadingAttendance(false);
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
            <Text style={styles.sectionTitle}>View Student Attendance</Text>

            {/* ── Required Attendance Threshold Card ── */}
            <View style={styles.thresholdCard}>
              <View style={styles.thresholdHeader}>
                <MCIcon name="percent-outline" size={20} color={GREEN_DARK} style={{ marginRight: 8 }} />
                <Text style={styles.thresholdTitle}>Required Attendance Percentage</Text>
              </View>
              <Text style={styles.thresholdSub}>
                Current mandatory minimum: <Text style={{ fontWeight: '700', color: GREEN_DARK }}>{minPercentage}%</Text>
              </Text>
              <View style={styles.presetRow}>
                {[60, 65, 70, 75].map((val) => (
                  <TouchableOpacity
                    key={val}
                    style={[
                      styles.presetChip,
                      parseInt(thresholdInput, 10) === val && styles.presetChipActive,
                    ]}
                    onPress={() => setThresholdInput(String(val))}
                  >
                    <Text
                      style={[
                        styles.presetChipText,
                        parseInt(thresholdInput, 10) === val && styles.presetChipTextActive,
                      ]}
                    >
                      {val}%
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.thresholdInputRow}>
                <TextInput
                  style={styles.thresholdInput}
                  keyboardType="numeric"
                  maxLength={3}
                  value={thresholdInput}
                  onChangeText={setThresholdInput}
                  placeholder="75"
                  placeholderTextColor={GRAY_TEXT}
                />
                <TouchableOpacity
                  style={styles.saveThresholdBtn}
                  onPress={handleSaveThreshold}
                  disabled={savingThreshold}
                >
                  {savingThreshold ? (
                    <ActivityIndicator size="small" color={WHITE} />
                  ) : (
                    <Text style={styles.saveThresholdBtnText}>Save %</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>

            {/* ── Content Box with dropdowns ── */}
            <View style={styles.contentBox}>

              <DropdownPicker
                label="Select Session"
                placeholder="Choose a session"
                options={sessionsList}
                value={selectedSession}
                onChange={(val) => {
                  setSelectedSession(val);
                  setSelectedSection(null);
                  setSelectedCourse(null);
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
                  setSelectedCourse(null);
                }}
              />

              <DropdownPicker
                label="Select Section"
                placeholder={sectionEnabled ? "Choose a section" : "Select semester first"}
                options={sectionsList}
                value={selectedSection}
                onChange={(val) => {
                  setSelectedSection(val);
                  setSelectedCourse(null);
                }}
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
              <TouchableOpacity style={styles.viewButton} onPress={handleViewAttendance}>
                <MCIcon name="eye-outline" size={18} color={WHITE} style={{ marginRight: 8 }} />
                <Text style={styles.viewButtonText}>View Attendance Records</Text>
              </TouchableOpacity>

            </View>

            {/* ── Attendance Overview Card ── */}
            {loadingAttendance && (
              <View style={{ paddingVertical: 24, alignItems: "center" }}>
                <ActivityIndicator size="large" color={GREEN_MID} />
                <Text style={{ marginTop: 8, color: GRAY_TEXT }}>Loading attendance records...</Text>
              </View>
            )}

            {!loadingAttendance && hasSearched && (
              <View style={styles.overviewCard}>
                <View style={styles.overviewHeaderRow}>
                  <Text style={styles.overviewTitle}>Attendance Overview</Text>
                  <Text style={styles.overviewCount}>{studentsList.length} Students</Text>
                </View>

                {studentsList.length === 0 ? (
                  <Text style={{ color: GRAY_TEXT, textAlign: 'center', paddingVertical: 16 }}>
                    No attendance records found for the selected filter.
                  </Text>
                ) : (
                  studentsList.map((student) => {
                    const isLow = student.percent < minPercentage;
                    return (
                      <View key={student.id} style={styles.overviewRow}>
                        <View style={{ flex: 1, marginRight: 10 }}>
                          <Text style={styles.overviewName}>{student.name}</Text>
                          <Text style={styles.overviewRoll}>
                            {student.roll} {student.section ? `• ${student.section}` : ''} • {student.attended}/{student.total} classes
                          </Text>
                        </View>
                        <View style={[styles.percentBadge, isLow && styles.percentBadgeLow]}>
                          <Text style={styles.percentBadgeText}>{student.percent}%</Text>
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            )}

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

  // Green / Red percentage badge
  percentBadge: {
    backgroundColor: GREEN_MID,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  percentBadgeLow: {
    backgroundColor: "#dc2626",
  },
  percentBadgeText: {
    color: WHITE,
    fontSize: 15,
    fontWeight: "700",
  },
  overviewHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  overviewCount: {
    fontSize: 12,
    fontWeight: "600",
    color: GRAY_TEXT,
  },

  // ── Threshold Card ──
  thresholdCard: {
    backgroundColor: "#f0fdf4",
    borderWidth: 1,
    borderColor: "#bbf7d0",
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },
  thresholdHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  thresholdTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: GREEN_DARK,
  },
  thresholdSub: {
    fontSize: 13,
    color: "#374151",
    marginBottom: 10,
  },
  presetRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 10,
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: WHITE,
    borderWidth: 1,
    borderColor: "#d1d5db",
  },
  presetChipActive: {
    backgroundColor: GREEN_MID,
    borderColor: GREEN_MID,
  },
  presetChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: BLACK_TEXT,
  },
  presetChipTextActive: {
    color: WHITE,
  },
  thresholdInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  thresholdInput: {
    flex: 1,
    backgroundColor: WHITE,
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 15,
    color: BLACK_TEXT,
    fontWeight: "600",
  },
  saveThresholdBtn: {
    backgroundColor: GREEN_MID,
    borderRadius: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  saveThresholdBtnText: {
    color: WHITE,
    fontSize: 14,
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