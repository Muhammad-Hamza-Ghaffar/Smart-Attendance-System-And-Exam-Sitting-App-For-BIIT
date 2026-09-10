import React, { useState } from "react";
import {
  SafeAreaView,
  Text,
  View,
  TouchableOpacity,
  StyleSheet,
  Image,
  StatusBar,
  FlatList,
  Alert,
} from "react-native";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";

// ─────────────────────────────────────────
// Dynamic Student Data
// ─────────────────────────────────────────

// ─────────────────────────────────────────
// Student Card
// ─────────────────────────────────────────
const StudentCard = ({ student, editMode, onToggle }) => {
  const isPresent = student.status === "Present";

  return (
    <View style={styles.studentCard}>
      {/* Left: student info */}
      <View style={styles.cardLeft}>
        <Text style={styles.studentName}>{student.name}</Text>
        <Text style={styles.studentRoll}>{student.roll}</Text>
      </View>

      {/* Right: P / A badge */}
      <TouchableOpacity
        style={[
          styles.badge,
          isPresent ? styles.badgePresent : styles.badgeAbsent,
          !editMode && styles.badgeDisabled,
        ]}
        onPress={() => editMode && onToggle(student.id)}
        activeOpacity={editMode ? 0.7 : 1}
      >
        <Text style={styles.badgeText}>{isPresent ? "P" : "A"}</Text>
      </TouchableOpacity>
    </View>
  );
};

// ─────────────────────────────────────────
// Main Screen
// ─────────────────────────────────────────
const TeacherScreen2_Attendance = ({ route, navigation }) => {
  const { secId, subject, section, date } = route.params || {};
  const [students, setStudents] = useState([]);
  const [editMode, setEditMode] = useState(false);
  const [loading, setLoading] = useState(true);

  React.useEffect(() => {
    if (!secId) return;
    const fetchStudents = async () => {
      try {
        setLoading(true);
        const { fetchApi } = require('../services/api');
        const data = await fetchApi(`/api/teacher/section/${secId}/students`);
        
        const formattedStudents = data.map(s => ({
          id: s.StudentId.toString(),
          name: s.Name,
          roll: `ID-${s.StudentId}`,
          status: "Present"
        }));
        setStudents(formattedStudents);
      } catch (error) {
        console.error("Failed to fetch students:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchStudents();
  }, [secId]);

  // Calculate attendance counts
  const presentCount = students.filter(s => s.status === "Present").length;
  const absentCount = students.filter(s => s.status === "Absent").length;
  const totalCount = students.length;

  const toggleStatus = (id) => {
    setStudents((prev) =>
      prev.map((s) =>
        s.id === id
          ? { ...s, status: s.status === "Present" ? "Absent" : "Present" }
          : s
      )
    );
  };

  const handleSaveAttendance = () => {
    Alert.alert(
      "Save Attendance",
      `Present: ${presentCount}\nAbsent: ${absentCount}\nTotal: ${totalCount}\n\nDo you want to save this attendance?`,
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Save", 
          onPress: async () => {
             try {
                const { fetchApi } = require('../services/api');
                const payload = {
                   SecId: secId,
                   Date: date ? (typeof date === 'string' ? date.split('T')[0] : new Date(date).toISOString().split('T')[0]) : new Date().toISOString().split('T')[0],
                   Students: students.map(s => ({
                      StudentId: parseInt(s.id),
                      Status: s.status
                   }))
                };
                
                await fetchApi('/api/attendance/mark', {
                   method: 'POST',
                   body: JSON.stringify(payload)
                });
                
                Alert.alert("Success", "Attendance saved! The list will refresh.", [{ text: "OK", onPress: () => navigation.goBack() }]);
             } catch (error) {
                Alert.alert("Error", "Failed to save attendance");
                console.error(error);
             }
          }
        }
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={GREEN_DARK} />

      {/* ── HEADER ── */}
      <View style={styles.header}>
        <Image
          source={require("../assets/images/logo_biit.jpg")}
          style={styles.logo}
          resizeMode="contain"
        />
        <View style={styles.headerTextWrap}>
          <Text style={styles.instituteName}>
            Barani Institute Of Information Technology
          </Text>
          <Text style={styles.portalLabel}>Attendance Portal</Text>
        </View>
      </View>

      {/* ── WHITE CARD ── */}
      <View style={styles.card}>

        {/* Row 1: Back */}
        <TouchableOpacity style={styles.backRow} onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={20} color={GREEN_MID} />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>

        {/* Row 2: Edit Mode pill + red logout icon */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[
              styles.editModeBtn,
              editMode && styles.editModeBtnActive,
            ]}
            onPress={() => setEditMode(!editMode)}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons
              name="pencil-outline"
              size={15}
              color={editMode ? WHITE : GRAY_TEXT}
              style={{ marginRight: 5 }}
            />
            <Text style={[styles.editModeTxt, editMode && styles.editModeTxtActive]}>
              Edit Mode
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.logoutBtn} onPress={() => navigation.replace("Login")}>
            <MaterialCommunityIcons name="logout" size={18} color={WHITE} />
          </TouchableOpacity>
        </View>

        {/* Title */}
        <Text style={styles.pageTitle}>Mark Attendance</Text>
        <Text style={styles.pageSubtitle}>
          {subject} - {section} - Lecture
        </Text>

        {/* Edit mode hint */}
        {!editMode && (
          <View style={styles.hintBox}>
            <MaterialCommunityIcons name="information-outline" size={15} color={GRAY_TEXT} />
            <Text style={styles.hintText}>
              Enable Edit Mode to mark attendance
            </Text>
          </View>
        )}

        {/* Student List */}
        {loading ? (
             <Text style={{textAlign: 'center', marginVertical: 20}}>Loading Students...</Text>
        ) : (
            <FlatList
              data={students}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <StudentCard
                  student={item}
                  editMode={editMode}
                  onToggle={toggleStatus}
                />
              )}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.listContent}
            />
        )}

        {/* ── ATTENDANCE SUMMARY CARDS ── */}
        <View style={styles.summaryContainer}>
          {/* Present Card */}
          <View style={[styles.summaryCard, styles.presentSummaryCard]}>
            <MaterialCommunityIcons name="check-circle" size={28} color={GREEN_MID} />
            <Text style={styles.summaryLabel}>Present</Text>
            <Text style={styles.summaryNumber}>{presentCount}</Text>
          </View>

          {/* Absent Card */}
          <View style={[styles.summaryCard, styles.absentSummaryCard]}>
            <MaterialCommunityIcons name="close-circle" size={28} color={RED} />
            <Text style={styles.summaryLabel}>Absent</Text>
            <Text style={styles.summaryNumber}>{absentCount}</Text>
          </View>

          {/* Total Card */}
          <View style={[styles.summaryCard, styles.totalSummaryCard]}>
            <MaterialCommunityIcons name="account-group" size={28} color="#2196F3" />
            <Text style={styles.summaryLabel}>Total</Text>
            <Text style={styles.summaryNumber}>{totalCount}</Text>
          </View>
        </View>

        {/* ── SAVE BUTTON ── */}
        <TouchableOpacity 
          style={styles.saveButton} 
          onPress={handleSaveAttendance}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons name="content-save" size={20} color={WHITE} style={{ marginRight: 8 }} />
          <Text style={styles.saveButtonText}>Save Attendance</Text>
        </TouchableOpacity>

      </View>
    </SafeAreaView>
  );
};

export default TeacherScreen2_Attendance;

// ─────────────────────────────────────────
// Styles
// ─────────────────────────────────────────
const GREEN_DARK  = "#176734";
const GREEN_MID   = "#0e7245";
const WHITE       = "#ffffff";
const GRAY_TEXT   = "#6b7280";
const BLACK_TEXT  = "#111827";
const RED         = "#dc2626";

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: GREEN_DARK,
  },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1c7a3e",
    paddingHorizontal: 16,
    paddingTop: 20,
    marginTop: 45,
    paddingBottom: 10,
  },
  logo: {
    width: 54,
    height: 54,
    borderRadius: 27,
    marginRight: 10,
    backgroundColor: WHITE,
  },
  headerTextWrap: { flex: 1 },
  instituteName: {
    fontSize: 15,
    fontWeight: "bold",
    color: WHITE,
  },
  portalLabel: {
    fontSize: 13,
    color: WHITE,
    marginTop: 2,
  },

  // White card
  card: {
    flex: 1,
    backgroundColor: WHITE,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    marginTop: 12,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 20,
  },

  // Back row
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 12,
  },
  backText: {
    fontSize: 17,
    color: GREEN_MID,
    fontWeight: "600",
  },

  // Edit Mode + logout row
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 16,
  },

  // ── Edit Mode pill ──
  editModeBtn: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#d1d5db",
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: WHITE,
  },
  editModeBtnActive: {
    backgroundColor: GREEN_MID,
    borderColor: GREEN_MID,
  },
  editModeTxt: {
    fontSize: 14,
    color: GRAY_TEXT,
    fontWeight: "500",
  },
  editModeTxtActive: {
    color: WHITE,
    fontWeight: "700",
  },

  // Red logout circle
  logoutBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: RED,
    justifyContent: "center",
    alignItems: "center",
  },

  // Page title
  pageTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: GREEN_MID,
    marginBottom: 4,
  },
  pageSubtitle: {
    fontSize: 13,
    color: GRAY_TEXT,
    marginBottom: 10,
  },

  // Hint shown when edit mode is off
  hintBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#f9fafb",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
  },
  hintText: {
    fontSize: 13,
    color: GRAY_TEXT,
  },

  listContent: { 
    paddingBottom: 15,
  },

  // ── Student card ──
  studentCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: WHITE,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#95959599",
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 2,
  },
  cardLeft: {
    flex: 1,
    marginRight: 12,
  },
  studentName: {
    fontSize: 15,
    fontWeight: "600",
    color: BLACK_TEXT,
    marginBottom: 3,
  },
  studentRoll: {
    fontSize: 13,
    color: GRAY_TEXT,
  },

  // ── P / A badge ──
  badge: {
    width: 42,
    height: 42,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  badgePresent: {
    backgroundColor: GREEN_MID,
  },
  badgeAbsent: {
    backgroundColor: RED,
  },
  badgeDisabled: {
    opacity: 0.45,
  },
  badgeText: {
    color: WHITE,
    fontSize: 16,
    fontWeight: "700",
  },

  // ── Summary Cards (Present, Absent, Total) ──
  summaryContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
    marginBottom: 20,
    gap: 12,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: WHITE,
    borderRadius: 12,
    paddingVertical: 2,
    paddingHorizontal: 8,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  presentSummaryCard: {
    borderTopWidth: 3,
    borderTopColor: GREEN_MID,
  },
  absentSummaryCard: {
    borderTopWidth: 3,
    borderTopColor: RED,
  },
  totalSummaryCard: {
    borderTopWidth: 3,
    borderTopColor: "#2196F3",
  },
  summaryLabel: {
    fontSize: 12,
    color: GRAY_TEXT,
    marginTop: 6,
    marginBottom: 4,
    fontWeight: "500",
  },
  summaryNumber: {
    fontSize: 22,
    fontWeight: "bold",
    color: BLACK_TEXT,
  },

  // ── Save Button ──
  saveButton: {
    backgroundColor: GREEN_MID,
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  saveButtonText: {
    color: WHITE,
    fontSize: 16,
    fontWeight: "600",
  },
});