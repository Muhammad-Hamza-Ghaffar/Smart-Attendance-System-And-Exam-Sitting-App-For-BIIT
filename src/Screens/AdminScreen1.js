import React, { useState } from "react";
import {
  SafeAreaView,
  Text,
  View,
  TouchableOpacity,
  StyleSheet,
  Image,
  StatusBar,
  ScrollView,
  Dimensions,
  ActivityIndicator,
  Alert,
  Pressable,
  TextInput,
  Modal,
} from "react-native";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import MaterialIcons from "react-native-vector-icons/MaterialIcons";
import Ionicons from "react-native-vector-icons/Ionicons";
import { fetchApi } from '../services/api';
import * as DocumentPicker from '@react-native-documents/picker';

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
// Data type options for the radio list
// ─────────────────────────────────────────
const DATA_TYPES = [
  { id: "teacher", label: "Teacher", icon: "account-tie-outline", lib: "MaterialCommunityIcons" },
  { id: "student", label: "Student", icon: "account-outline", lib: "MaterialCommunityIcons" },
  { id: "timetable", label: "Timetable", icon: "calendar-blank-outline", lib: "MaterialCommunityIcons" },
  { id: "seatingplan", label: "Sitting Plan", icon: "chair-school", lib: "MaterialCommunityIcons" },
  { id: "calendar", label: "Academic Calendar", icon: "calendar-star", lib: "MaterialCommunityIcons" },
];

const WEEK_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// ─────────────────────────────────────────
// Menu dropdown items
// ─────────────────────────────────────────
const MENU_ITEMS = [
  { title: "Import Data", icon: "upload", lib: "MaterialCommunityIcons" },
  { title: "View Timetable", icon: "calendar-blank-outline", lib: "MaterialCommunityIcons" },
  { title: "View Attendance", icon: "chart-bar", lib: "MaterialCommunityIcons" },
  { title: "Delete Data", icon: "delete-outline", lib: "MaterialCommunityIcons", color: "#f9f9f9ff" },
  { title: "Logout", icon: "logout", lib: "MaterialCommunityIcons", color: "#fffefeff" },
];

// ─────────────────────────────────────────
// Helper: render icon from MaterialCommunityIcons
// ─────────────────────────────────────────
const MCIcon = ({ name, size, color, style }) => (
  <MaterialCommunityIcons name={name} size={size} color={color} style={style} />
);

// ─────────────────────────────────────────
// Main Screen
// ─────────────────────────────────────────
const AdminScreen1_Dashboard = ({ navigation }) => {
  const handleLogout = () => {
    Alert.alert("Logout", "Are you sure you want to logout?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        onPress: () => {
          navigation.reset({
            index: 0,
            routes: [{ name: "Login" }],
          });
        }
      },
    ]);
  };

  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedType, setSelectedType] = useState("teacher");
  const [fileName, setFileName] = useState(null);
  const [fileUri, setFileUri] = useState(null);
  const [fileType, setFileType] = useState(null);
  const [importing, setImporting] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);

  // Seating Plan Short-Attendance Report State
  const [seatingResult, setSeatingResult] = useState(null);

  // Propose Slot Modal States
  const [proposeModalOpen, setProposeModalOpen] = useState(false);
  const [selectedReschedule, setSelectedReschedule] = useState(null);
  const [proposeDate, setProposeDate] = useState('');
  const [proposeTime, setProposeTime] = useState('');
  const [proposeVenue, setProposeVenue] = useState('');
  const [proposeNote, setProposeNote] = useState('');
  const [submittingProposal, setSubmittingProposal] = useState(false);

  // Holiday & Day Override Manager States
  const [calendarModalOpen, setCalendarModalOpen] = useState(false);
  const [calendarOverview, setCalendarOverview] = useState({ Events: [], Overrides: [], TodayStatus: null });
  const [loadingCalendar, setLoadingCalendar] = useState(false);
  const [overrideDate, setOverrideDate] = useState(new Date().toISOString().split('T')[0]);
  const [overrideAction, setOverrideAction] = useState('Holiday'); // 'Holiday' | 'DayOverride'
  const [overrideFollowDay, setOverrideFollowDay] = useState('Monday');
  const [overrideReason, setOverrideReason] = useState('');
  const [savingOverride, setSavingOverride] = useState(false);

  const loadCalendarOverview = async () => {
    try {
      setLoadingCalendar(true);
      const data = await fetchApi('/api/admin/calendar/overview');
      setCalendarOverview({
        Events: Array.isArray(data?.Events) ? data.Events : [],
        Overrides: Array.isArray(data?.Overrides) ? data.Overrides : [],
        TodayStatus: data?.TodayStatus || null,
      });
    } catch (err) {
      console.log("Calendar overview error:", err);
    } finally {
      setLoadingCalendar(false);
    }
  };

  const handleOpenCalendarManager = () => {
    setOverrideDate(new Date().toISOString().split('T')[0]);
    setOverrideReason('');
    setCalendarModalOpen(true);
    loadCalendarOverview();
  };

  const handleSaveOverride = async () => {
    if (!overrideDate.trim()) {
      Alert.alert("Date Required", "Please enter a valid date (YYYY-MM-DD).");
      return;
    }
    if (overrideAction === 'Holiday' && !overrideReason.trim()) {
      Alert.alert("Reason Required", "Please enter a reason for marking this holiday.");
      return;
    }
    try {
      setSavingOverride(true);
      await fetchApi('/api/admin/calendar/override', {
        method: 'POST',
        body: JSON.stringify({
          TargetDate: overrideDate.trim(),
          ActionType: overrideAction,
          FollowDay: overrideAction === 'DayOverride' ? overrideFollowDay : null,
          Reason: overrideReason.trim(),
        }),
      });
      Alert.alert(
        "✅ Saved",
        overrideAction === 'Holiday'
          ? `${overrideDate} marked as Holiday and teachers/students notified.`
          : `Day override saved: ${overrideDate} will follow ${overrideFollowDay}'s timetable.`
      );
      setOverrideReason('');
      loadCalendarOverview();
    } catch (err) {
      Alert.alert("Error", err.message || "Failed to save schedule override.");
    } finally {
      setSavingOverride(false);
    }
  };

  const handleDeleteOverride = async (overrideId) => {
    try {
      await fetchApi(`/api/admin/calendar/override/${overrideId}`, { method: 'DELETE' });
      loadCalendarOverview();
    } catch (err) {
      Alert.alert("Error", err.message || "Failed to remove override.");
    }
  };

  const loadNotifications = async () => {
    try {
      const data = await fetchApi('/api/admin/notifications');
      setNotifications(data || []);
    } catch (err) {
      console.log("Notif load error:", err);
    }
  };

  const handleOpenProposeModal = (item) => {
    setSelectedReschedule(item);
    // Find next Saturday or free weekend day as default suggested date
    const today = new Date();
    const daysUntilSaturday = (6 - today.getDay() + 7) % 7 || 7;
    const nextSat = new Date();
    nextSat.setDate(today.getDate() + daysUntilSaturday);
    const yyyy = nextSat.getFullYear();
    const mm = String(nextSat.getMonth() + 1).padStart(2, '0');
    const dd = String(nextSat.getDate()).padStart(2, '0');

    setProposeDate(`${yyyy}-${mm}-${dd}`);
    setProposeTime("09:00 - 10:30");
    setProposeVenue(item.SlotType === 'Lab' ? 'Lab-1' : 'LT-1');
    setProposeNote(`Weekend slot allocated. Students of ${item.Section} are free at this time.`);
    setProposeModalOpen(true);
  };

  const handleSubmitProposal = async () => {
    if (!proposeDate.trim() || !proposeTime.trim() || !proposeVenue.trim()) {
      Alert.alert("Missing Fields", "Please provide Rescheduled Date, Time Slot, and Venue.");
      return;
    }
    try {
      setSubmittingProposal(true);
      await fetchApi('/api/admin/reschedule/propose', {
        method: 'POST',
        body: JSON.stringify({
          RescheduleId: selectedReschedule.RescheduleId,
          RescheduledDate: proposeDate.trim(),
          TimeSlot: proposeTime.trim(),
          Venue: proposeVenue.trim(),
          AdminNote: proposeNote.trim()
        })
      });
      setProposeModalOpen(false);
      Alert.alert(
        "Proposal Sent",
        `Free slot proposed successfully! Teacher ${selectedReschedule.TeacherName} has been notified to accept the slot.`
      );
      loadNotifications();
    } catch (err) {
      console.log("Submit proposal error:", err);
      Alert.alert("Error", err.message || "Failed to submit slot proposal.");
    } finally {
      setSubmittingProposal(false);
    }
  };

  const handleBrowseFile = async () => {
    try {
      const res = await DocumentPicker.pick({
        type: [DocumentPicker.types.allFiles],
      });

      const file = res[0];
      setFileName(file.name);
      setFileUri(file.uri);
      setFileType(file.type);
    } catch (err) {
      if (DocumentPicker.isErrorWithCode(err) && err.code === DocumentPicker.errorCodes.OPERATION_CANCELED) {
        console.log("User cancelled the picker");
      } else {
        console.error("DocumentPicker Error:", err);
        Alert.alert("Error", "Failed to pick document");
      }
    }
  };

  const handleImport = async () => {
    if (!fileUri) {
      Alert.alert("Error", "Please select a file first");
      return;
    }

    try {
      setImporting(true);

      console.log('[Upload] Starting upload:', { fileName, fileUri, fileType, selectedType });

      const isExcel = fileName && /\.xlsx?$/i.test(fileName);
      const formData = new FormData();
      formData.append('file', {
        uri: fileUri,
        name: fileName || 'upload.xlsx',
        type: fileType || (isExcel ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'text/csv'),
      });

      const endpointMap = {
        teacher: '/api/admin/upload/teachers',
        student: '/api/admin/upload/students',
        timetable: '/api/admin/upload/timetable',
        seatingplan: '/api/admin/upload/seatingplan',
        calendar: '/api/admin/upload/academic-calendar',
      };
      const endpoint = endpointMap[selectedType] || '/api/admin/upload/students';

      console.log('[Upload] Sending to endpoint:', endpoint);

      const res = await fetchApi(endpoint, {
        method: 'POST',
        body: formData,
      });

      console.log('[Upload] Success response:', res);
      setFileName(null);
      setFileUri(null);
      if (selectedType === 'seatingplan' && res && Array.isArray(res.rooms)) {
        setSeatingResult(res);
        navigation.navigate('AdminSeatingPlanScreen', { seatingResult: res });
      } else {
        Alert.alert("✅ Success", res.message || "Data imported successfully");
      }
    } catch (error) {
      console.error("[Upload] Failed:", error);
      Alert.alert(
        "❌ Upload Failed",
        error.message || "Failed to import data.\n\nCheck:\n• API server is running\n• File format is correct (.xlsx or .csv)"
      );
    } finally {
      setImporting(false);
    }
  };

  // Label for the import button changes based on selection
  const importLabel =
    selectedType === "teacher"
      ? "Import Teacher Data"
      : selectedType === "student"
        ? "Import Student Data"
        : selectedType === "seatingplan"
          ? "Import Sitting Plan Data"
          : selectedType === "calendar"
            ? "Import Academic Calendar"
            : "Import Timetable Data";

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <ScrollView>
        <View style={styles.overlay}>

          {/* ── HEADER ── */}
          <View style={styles.headerContainer}>
            <View style={styles.logoWrapper}>
              <View style={styles.logoContainer}>
                <Image
                  source={require("../assets/images/logo_biit.png")}
                  style={styles.logo}
                />
              </View>
              <View style={styles.textContainer}>
                <Text style={styles.instituteName}>
                  Barani Institute Of Information Technology
                </Text>
                <Text style={styles.attendancePortal}>Attendance Portal</Text>
              </View>

              {/* Notification Bell Icon */}
              <TouchableOpacity
                style={{ padding: 8, backgroundColor: "rgba(255,255,255,0.2)", borderRadius: 20, position: 'relative' }}
                onPress={() => navigation.navigate("AdminNotificationScreen")}
              >
                <MCIcon name="bell-outline" size={24} color={WHITE} />
                {notifications.length > 0 && (
                  <View style={{ position: 'absolute', top: -4, right: -4, backgroundColor: '#dc2626', borderRadius: 10, width: 18, height: 18, justifyContent: 'center', alignItems: 'center' }}>
                    <Text style={{ color: WHITE, fontSize: 10, fontWeight: 'bold' }}>{notifications.length}</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Notification Dropdown */}
          {notifOpen && (
            <View style={{ backgroundColor: GREEN_MID, borderRadius: 12, marginBottom: 15, overflow: 'hidden' }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', padding: 12, backgroundColor: GREEN_DARK, alignItems: 'center' }}>
                <Text style={{ color: WHITE, fontWeight: 'bold', fontSize: 16 }}>Admin Notifications</Text>
                <TouchableOpacity onPress={() => setNotifOpen(false)}>
                  <MCIcon name="close" size={20} color={WHITE} />
                </TouchableOpacity>
              </View>
              <ScrollView style={{ maxHeight: 320, padding: 10 }}>
                {notifications.length === 0 ? (
                  <Text style={{ color: WHITE, textAlign: 'center', opacity: 0.8, paddingVertical: 15 }}>No notifications.</Text>
                ) : (
                  notifications.map((item, idx) => {
                    const isResched = item.Type === 'Reschedule';
                    const isPending = item.Status === 'Pending Admin' || item.Status === 'Pending';
                    const isProposed = item.Status === 'Proposed';
                    const isConfirmed = item.Status === 'Confirmed';

                    return (
                      <View key={idx} style={{ backgroundColor: WHITE, borderRadius: 8, padding: 12, marginBottom: 8 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                          <MCIcon
                            name={isResched ? "calendar-clock" : "information-outline"}
                            size={22}
                            color={isConfirmed ? "#16a34a" : isProposed ? "#2563eb" : "#d97706"}
                            style={{ marginRight: 8, marginTop: 2 }}
                          />
                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                              <Text style={{ fontWeight: 'bold', color: '#111', fontSize: 13.5 }}>{item.Title}</Text>
                              {isResched && item.SlotType && (
                                <View style={{
                                  backgroundColor: item.SlotType === 'Lab' ? '#f3e8ff' : '#e0f2fe',
                                  borderColor: item.SlotType === 'Lab' ? '#d8b4fe' : '#bae6fd',
                                  borderWidth: 1,
                                  borderRadius: 4,
                                  paddingHorizontal: 6,
                                  paddingVertical: 1
                                }}>
                                  <Text style={{
                                    fontSize: 10,
                                    fontWeight: 'bold',
                                    color: item.SlotType === 'Lab' ? '#7e22ce' : '#0369a1'
                                  }}>
                                    {item.SlotType}
                                  </Text>
                                </View>
                              )}
                            </View>
                            <Text style={{ color: '#334155', fontSize: 12, marginTop: 3, lineHeight: 17 }}>{item.Detail}</Text>
                            <Text style={{ color: '#94a3b8', fontSize: 10, marginTop: 4 }}>{new Date(item.Date).toLocaleString()}</Text>
                          </View>
                        </View>

                        {/* Admin Action for Reschedule Request */}
                        {isResched && isPending && (
                          <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 0.8, borderTopColor: '#f1f5f9', flexDirection: 'row', justifyContent: 'flex-end' }}>
                            <TouchableOpacity
                              style={{
                                backgroundColor: GREEN_DARK,
                                flexDirection: 'row',
                                alignItems: 'center',
                                paddingHorizontal: 12,
                                paddingVertical: 6,
                                borderRadius: 6,
                                gap: 5
                              }}
                              onPress={() => handleOpenProposeModal(item)}
                              activeOpacity={0.8}
                            >
                              <MCIcon name="calendar-plus" size={15} color="#fff" />
                              <Text style={{ color: '#fff', fontSize: 11.5, fontWeight: 'bold' }}>Propose Free Slot</Text>
                            </TouchableOpacity>
                          </View>
                        )}

                        {isResched && isProposed && (
                          <View style={{ marginTop: 6, backgroundColor: '#eff6ff', padding: 6, borderRadius: 5, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <MCIcon name="clock-outline" size={13} color="#2563eb" />
                            <Text style={{ color: '#1d4ed8', fontSize: 11, fontWeight: '600' }}>
                              Awaiting Teacher Acceptance ({item.RescheduledDate} • {item.RescheduledTime})
                            </Text>
                          </View>
                        )}

                        {isResched && isConfirmed && (
                          <View style={{ marginTop: 6, backgroundColor: '#f0fdf4', padding: 6, borderRadius: 5, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <MCIcon name="check-circle" size={13} color="#16a34a" />
                            <Text style={{ color: '#15803d', fontSize: 11, fontWeight: '600' }}>
                              Confirmed Reschedule ({item.RescheduledDate} • {item.RescheduledTime} • {item.RescheduledVenue})
                            </Text>
                          </View>
                        )}
                      </View>
                    );
                  })
                )}
              </ScrollView>
            </View>
          )}

          {/* ── WHITE CARD ── */}
          <View style={styles.card}>

            {/* ── Menu Button (top-left, no green bar) ── */}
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
                <View style={styles.dropdown}>
                  {MENU_ITEMS.map((item, index) => (
                    <Pressable
                      key={index}
                      style={({ pressed }) => [
                        styles.dropdownItem,
                        pressed && styles.dropdownItemPressed,
                      ]}
                      onPress={() => {
                        setMenuOpen(false);
                        if (item.title === "Logout") {
                          handleLogout();
                        } else if (item.title === "View Timetable") {
                          navigation.navigate("AdminScreen2_ViewTimetable");
                        } else if (item.title === "View Attendance") {
                          navigation.navigate("AdminScreen3_ViewAttendance");
                        } else if (item.title === "Delete Data") {
                          navigation.navigate("AdminScreen4_DeleteData");
                        }
                      }}
                    >
                      <MCIcon name={item.icon} size={20} color={item.color || WHITE} style={{ marginRight: 12 }} />
                      <Text style={[styles.dropdownText, item.color && { color: item.color }]}>{item.title}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>

            {/* ── Page Title ── */}
            <Text style={styles.pageTitle}>Admin Dashboard</Text>

            {/* ── Import Data Section ── */}
            <Text style={styles.sectionTitle}>Import Data</Text>
            <Text style={styles.sectionSubtitle}>Select Data Type</Text>

            {/* Radio Options */}
            {DATA_TYPES.map((type) => {
              const isSelected = selectedType === type.id;
              return (
                <TouchableOpacity
                  key={type.id}
                  style={[styles.radioRow, isSelected && styles.radioRowSelected]}
                  onPress={() => setSelectedType(type.id)}
                  activeOpacity={0.7}
                >
                  {/* Radio circle */}
                  <View style={styles.radioCircleOuter}>
                    {isSelected && <View style={styles.radioCircleInner} />}
                  </View>

                  {/* Icon */}
                  <MCIcon
                    name={type.icon}
                    size={22}
                    color={GREEN_MID}
                    style={{ marginRight: 10 }}
                  />

                  {/* Label */}
                  <Text style={styles.radioLabel}>{type.label}</Text>
                </TouchableOpacity>
              );
            })}

            {/* ── File Upload Box ── */}
            <View style={styles.uploadBox}>
              {/* Document icon */}
              <MCIcon name="file-document-outline" size={60} color={GREEN_MID} />

              {/* Browse File button */}
              <TouchableOpacity style={styles.browseButton} onPress={handleBrowseFile}>
                <MCIcon name="upload" size={16} color={GREEN_MID} style={{ marginRight: 6 }} />
                <Text style={styles.browseText}>Browse File</Text>
              </TouchableOpacity>

              {/* Show file name if picked, otherwise show supported formats */}
              <Text style={styles.uploadHint}>
                {fileName
                  ? `Selected: ${fileName}`
                  : "Supported formats: CSV, Excel (.xlsx, .xls)"}
              </Text>
            </View>

            {/* ── Import Button ── */}
            <TouchableOpacity
              style={[styles.importButton, importing && { opacity: 0.7 }]}
              onPress={handleImport}
              disabled={importing}
            >
              {importing ? (
                <ActivityIndicator color={WHITE} style={{ marginRight: 8 }} />
              ) : (
                <MCIcon name="upload" size={18} color={WHITE} style={{ marginRight: 8 }} />
              )}
              <Text style={styles.importButtonText}>{importing ? "Importing..." : importLabel}</Text>
            </TouchableOpacity>

            {/* ── Reopen Seating Plan Report Button (if uploaded) ── */}
            {seatingResult && (
              <TouchableOpacity
                style={[styles.calendarManageBtn, { borderColor: '#dc2626', backgroundColor: '#fef2f2' }]}
                onPress={() => navigation.navigate('AdminSeatingPlanScreen', { seatingResult })}
                activeOpacity={0.85}
              >
                <MCIcon name="chair-school" size={18} color="#dc2626" style={{ marginRight: 8 }} />
                <Text style={[styles.calendarManageBtnText, { color: '#dc2626' }]}>
                  View Sitting Plan Report ({seatingResult.shortCount} Short Attendance)
                </Text>
              </TouchableOpacity>
            )}

            {/* ── Holiday & Day Override Manager Button ── */}
            <TouchableOpacity
              style={styles.calendarManageBtn}
              onPress={handleOpenCalendarManager}
              activeOpacity={0.85}
            >
              <MCIcon name="calendar-edit" size={18} color={GREEN_DARK} style={{ marginRight: 8 }} />
              <Text style={styles.calendarManageBtnText}>Manage Holidays & Day Override</Text>
            </TouchableOpacity>

          </View>
        </View>
      </ScrollView>

      {/* ── PROPOSE FREE MAKEUP SLOT MODAL (ADMIN) ── */}
      <Modal visible={proposeModalOpen} transparent animationType="fade">
        <View style={styles.proposeModalOverlay}>
          <View style={styles.proposeModalContainer}>
            <View style={styles.proposeModalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <View style={styles.proposeIconCircle}>
                  <MCIcon name="calendar-clock" size={22} color={GREEN_DARK} />
                </View>
                <View style={{ marginLeft: 10, flex: 1 }}>
                  <Text style={styles.proposeModalTitle}>Propose Free Makeup Slot</Text>
                  <Text style={styles.proposeModalSubtitle} numberOfLines={1}>
                    {selectedReschedule ? `${selectedReschedule.Subject} (${selectedReschedule.Section}) • ${selectedReschedule.TeacherName}` : ''}
                  </Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setProposeModalOpen(false)}>
                <MCIcon name="close" size={22} color="#6b7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ padding: 18 }} keyboardShouldPersistTaps="handled">
              {selectedReschedule && (
                <View style={styles.classInfoBadge}>
                  <Text style={styles.classInfoText}>
                    <Text style={{ fontWeight: 'bold' }}>Slot Type: </Text>{selectedReschedule.SlotType}
                    {"  |  "}<Text style={{ fontWeight: 'bold' }}>Reason: </Text>{selectedReschedule.Reason}
                  </Text>
                </View>
              )}

              <Text style={styles.inputLabel}>Reschedule Date (e.g. Weekend / Free Day) *</Text>
              <TextInput
                style={styles.proposeInput}
                placeholder="YYYY-MM-DD (e.g. 2026-11-21)"
                placeholderTextColor="#9ca3af"
                value={proposeDate}
                onChangeText={setProposeDate}
              />

              <Text style={styles.inputLabel}>Time Slot *</Text>
              <TextInput
                style={styles.proposeInput}
                placeholder="e.g. 09:00 - 10:30 or 11:30 - 01:00"
                placeholderTextColor="#9ca3af"
                value={proposeTime}
                onChangeText={setProposeTime}
              />

              <Text style={styles.inputLabel}>Venue (LT / Lab) *</Text>
              <TextInput
                style={styles.proposeInput}
                placeholder={selectedReschedule?.SlotType === 'Lab' ? "e.g. Lab-1, Lab-2" : "e.g. LT-1, LT-6"}
                placeholderTextColor="#9ca3af"
                value={proposeVenue}
                onChangeText={setProposeVenue}
              />

              <Text style={styles.inputLabel}>Admin Note</Text>
              <TextInput
                style={[styles.proposeInput, { minHeight: 60, textAlignVertical: 'top' }]}
                placeholder="Note regarding student availability or room free slot..."
                placeholderTextColor="#9ca3af"
                multiline
                numberOfLines={2}
                value={proposeNote}
                onChangeText={setProposeNote}
              />

              <Text style={styles.proposalNoticeText}>
                ℹ️ When submitted, the teacher will receive a notification with this slot proposal and an Accept button. Once accepted, students will be notified in advance.
              </Text>

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 18, marginBottom: 15 }}>
                <TouchableOpacity
                  style={styles.proposeCancelBtn}
                  onPress={() => setProposeModalOpen(false)}
                  disabled={submittingProposal}
                >
                  <Text style={styles.proposeCancelBtnText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.proposeSubmitBtn, submittingProposal && { opacity: 0.6 }]}
                  onPress={handleSubmitProposal}
                  disabled={submittingProposal}
                >
                  {submittingProposal ? (
                    <ActivityIndicator size="small" color={WHITE} />
                  ) : (
                    <>
                      <MCIcon name="send" size={16} color={WHITE} style={{ marginRight: 6 }} />
                      <Text style={styles.proposeSubmitBtnText}>Send Proposal</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── HOLIDAY & DAY OVERRIDE MANAGER MODAL ── */}
      <Modal visible={calendarModalOpen} transparent animationType="slide">
        <View style={styles.proposeModalOverlay}>
          <View style={[styles.proposeModalContainer, { maxHeight: '88%' }]}>
            <View style={styles.proposeModalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <View style={styles.proposeIconCircle}>
                  <MCIcon name="calendar-edit" size={22} color={GREEN_DARK} />
                </View>
                <View style={{ marginLeft: 10, flex: 1 }}>
                  <Text style={styles.proposeModalTitle}>Holidays & Day Override</Text>
                  <Text style={styles.proposeModalSubtitle}>Mark unexpected holiday or override timetable day</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setCalendarModalOpen(false)}>
                <MCIcon name="close" size={22} color="#6b7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ padding: 16 }} keyboardShouldPersistTaps="handled">
              <Text style={styles.inputLabel}>Target Date (YYYY-MM-DD) *</Text>
              <View style={styles.dateInputRow}>
                <TextInput
                  style={styles.dateInput}
                  value={overrideDate}
                  onChangeText={setOverrideDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#9ca3af"
                />
                <TouchableOpacity
                  style={styles.todayButton}
                  onPress={() => setOverrideDate(new Date().toISOString().split('T')[0])}
                >
                  <Text style={styles.todayButtonText}>Today</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.inputLabel}>Action Type *</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                <TouchableOpacity
                  style={[styles.modeChip, overrideAction === 'Holiday' && styles.modeChipActive]}
                  onPress={() => setOverrideAction('Holiday')}
                >
                  <Text style={[styles.modeChipText, overrideAction === 'Holiday' && styles.modeChipTextActive]}>
                    Mark Holiday
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modeChip, overrideAction === 'DayOverride' && styles.modeChipActive]}
                  onPress={() => setOverrideAction('DayOverride')}
                >
                  <Text style={[styles.modeChipText, overrideAction === 'DayOverride' && styles.modeChipTextActive]}>
                    Day Override
                  </Text>
                </TouchableOpacity>
              </View>

              {overrideAction === 'DayOverride' && (
                <>
                  <Text style={styles.inputLabel}>Follow Which Day's Timetable? *</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                    {WEEK_DAYS.map((day) => (
                      <TouchableOpacity
                        key={day}
                        style={[styles.dayChip, overrideFollowDay === day && styles.dayChipActive]}
                        onPress={() => setOverrideFollowDay(day)}
                      >
                        <Text style={[styles.dayChipText, overrideFollowDay === day && styles.dayChipTextActive]}>
                          {day.slice(0, 3)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}

              <Text style={styles.inputLabel}>Reason / Note {overrideAction === 'Holiday' ? '*' : '(Optional)'}</Text>
              <TextInput
                style={styles.proposeInput}
                value={overrideReason}
                onChangeText={setOverrideReason}
                placeholder={overrideAction === 'Holiday' ? "e.g. Emergency / Rain Holiday" : "e.g. Running Monday timetable after holiday"}
                placeholderTextColor="#9ca3af"
              />

              <TouchableOpacity
                style={[styles.importButton, { marginTop: 14 }, savingOverride && { opacity: 0.7 }]}
                onPress={handleSaveOverride}
                disabled={savingOverride}
              >
                {savingOverride ? (
                  <ActivityIndicator color={WHITE} size="small" />
                ) : (
                  <Text style={styles.importButtonText}>Save & Notify All</Text>
                )}
              </TouchableOpacity>

              {/* Active Overrides List */}
              <Text style={[styles.inputLabel, { marginTop: 18, fontSize: 13.5 }]}>Active Overrides & Holidays</Text>
              {loadingCalendar ? (
                <ActivityIndicator color={GREEN_DARK} style={{ marginVertical: 12 }} />
              ) : calendarOverview.Overrides.length === 0 ? (
                <Text style={{ fontSize: 12, color: GRAY_TEXT, marginTop: 4 }}>No manual overrides set.</Text>
              ) : (
                calendarOverview.Overrides.map((ov) => (
                  <View key={ov.OverrideId} style={styles.overrideListRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: 'bold', color: BLACK_TEXT }}>
                        {ov.TargetDate} • {ov.ActionType === 'Holiday' ? 'Holiday' : `Follow ${ov.FollowDay}`}
                      </Text>
                      {!!ov.Reason && <Text style={{ fontSize: 11.5, color: GRAY_TEXT }}>{ov.Reason}</Text>}
                    </View>
                    <TouchableOpacity onPress={() => handleDeleteOverride(ov.OverrideId)} style={{ padding: 6 }}>
                      <MCIcon name="delete-outline" size={20} color="#dc2626" />
                    </TouchableOpacity>
                  </View>
                ))
              )}

              {/* Imported Academic Calendar Events */}
              <Text style={[styles.inputLabel, { marginTop: 16, fontSize: 13.5 }]}>
                Academic Calendar ({calendarOverview.Events.length})
              </Text>
              {calendarOverview.Events.length === 0 ? (
                <Text style={{ fontSize: 12, color: GRAY_TEXT, marginTop: 4, marginBottom: 12 }}>
                  No academic calendar uploaded yet. Select "Academic Calendar" above to upload.
                </Text>
              ) : (
                <View style={{ marginBottom: 16 }}>
                  {calendarOverview.Events.map((ev) => (
                    <View key={ev.CalendarId} style={styles.overrideListRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: BLACK_TEXT }}>
                          {ev.Title} ({ev.EventType})
                        </Text>
                        <Text style={{ fontSize: 11.5, color: GRAY_TEXT }}>
                          {ev.StartDate === ev.EndDate ? ev.StartDate : `${ev.StartDate} to ${ev.EndDate}`}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

export default AdminScreen1_Dashboard;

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
    marginBottom: 20,
  },
  logoWrapper: {
    flexDirection: "row",
    alignItems: "center",
  },
  logoContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  logo: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  textContainer: {
    marginLeft: 12,
    flex: 1,
  },
  instituteName: {
    color: WHITE,
    fontSize: 16,
    fontWeight: "bold",
    lineHeight: 22,
  },
  attendancePortal: {
    color: WHITE,
    fontSize: 13,
    opacity: 0.85,
    marginTop: 2,
  },

  // ── Card ──
  card: {
    backgroundColor: WHITE,
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 30,
    marginBottom: 30,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 6,
  },

  // ── Menu ──
  menuSection: {
    position: "relative",
    zIndex: 100,
    alignSelf: "flex-start",
    marginBottom: 10,
  },
  menuButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: GREEN_MID,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  menuButtonText: {
    color: WHITE,
    fontSize: 14,
    fontWeight: "bold",
  },
  dropdown: {
    position: "absolute",
    top: 40,
    left: 0,
    backgroundColor: GREEN_MID,
    borderRadius: 10,
    paddingVertical: 6,
    width: 210,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 10,
    zIndex: 999,
  },
  dropdownItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  dropdownItemPressed: {
    backgroundColor: "rgba(0, 0, 0, 0.15)",
  },
  dropdownText: {
    color: WHITE,
    fontSize: 14,
    fontWeight: "500",
  },

  // ── Headings ──
  pageTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: GREEN_DARK,
    textAlign: "center",
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: BLACK_TEXT,
    marginBottom: 2,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: GRAY_TEXT,
    marginBottom: 14,
  },

  // ── Radio Rows ──
  radioRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
    marginBottom: 4,
  },
  radioRowSelected: {
    backgroundColor: "#e8f5e9",
  },
  radioCircleOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: GREEN_MID,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  radioCircleInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: GREEN_MID,
  },
  radioLabel: {
    fontSize: 14,
    color: BLACK_TEXT,
    fontWeight: "500",
  },

  // ── Semester Start Date ──
  semesterDateContainer: {
    backgroundColor: "#f0fdf4",
    borderWidth: 1.5,
    borderColor: "#bbf7d0",
    borderRadius: 12,
    padding: 14,
    marginVertical: 12,
  },
  semesterDateHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  semesterDateTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: GREEN_DARK,
    marginLeft: 6,
  },
  semesterDateSubtitle: {
    fontSize: 12,
    color: GRAY_TEXT,
    marginBottom: 10,
  },
  dateInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  dateInput: {
    flex: 1,
    height: 42,
    backgroundColor: WHITE,
    borderWidth: 1,
    borderColor: "#86efac",
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 14,
    color: BLACK_TEXT,
    fontWeight: "600",
  },
  todayButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: GREEN_MID,
    paddingHorizontal: 14,
    height: 42,
    borderRadius: 8,
    justifyContent: "center",
  },
  todayButtonText: {
    color: WHITE,
    fontSize: 13,
    fontWeight: "bold",
  },

  // ── Upload Box ──
  uploadBox: {
    borderWidth: 1.5,
    borderColor: GREEN_MID,
    borderStyle: "dashed",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 24,
    paddingHorizontal: 16,
    marginTop: 12,
    marginBottom: 20,
    backgroundColor: "#f9fbf9",
  },
  browseButton: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: GREEN_MID,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 18,
    marginTop: 12,
    marginBottom: 8,
  },
  browseText: {
    color: GREEN_MID,
    fontSize: 13,
    fontWeight: "600",
  },
  uploadHint: {
    fontSize: 11,
    color: GRAY_TEXT,
    textAlign: "center",
  },

  // ── Import Button ──
  importButton: {
    flexDirection: "row",
    backgroundColor: GREEN_CARD,
    borderRadius: 25,
    paddingVertical: 13,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: GREEN_DARK,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 4,
  },
  importButtonText: {
    color: WHITE,
    fontSize: 15,
    fontWeight: "bold",
  },

  // ── Propose Slot Modal Styles ──
  proposeModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
  },
  proposeModalContainer: {
    backgroundColor: WHITE,
    borderRadius: 16,
    width: "100%",
    maxWidth: 440,
    maxHeight: "90%",
    overflow: "hidden",
    elevation: 6,
  },
  proposeModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  proposeIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#ecfdf5",
    justifyContent: "center",
    alignItems: "center",
  },
  proposeModalTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: BLACK_TEXT,
  },
  proposeModalSubtitle: {
    fontSize: 12,
    color: GRAY_TEXT,
    marginTop: 2,
  },
  classInfoBadge: {
    backgroundColor: "#f8fafc",
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: GREEN_DARK,
  },
  classInfoText: {
    fontSize: 12,
    color: "#334155",
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 4,
    marginTop: 8,
  },
  proposeInput: {
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: BLACK_TEXT,
    backgroundColor: "#f9fafb",
  },
  proposalNoticeText: {
    fontSize: 11.5,
    color: GRAY_TEXT,
    marginTop: 12,
    lineHeight: 17,
  },
  proposeCancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#d1d5db",
    alignItems: "center",
    justifyContent: "center",
  },
  proposeCancelBtnText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: "#4b5563",
  },
  proposeSubmitBtn: {
    flex: 1,
    flexDirection: "row",
    paddingVertical: 11,
    borderRadius: 8,
    backgroundColor: GREEN_DARK,
    alignItems: "center",
    justifyContent: "center",
  },
  proposeSubmitBtnText: {
    fontSize: 13.5,
    fontWeight: "bold",
    color: WHITE,
  },
  calendarManageBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f0fdf4",
    borderWidth: 1.5,
    borderColor: GREEN_DARK,
    borderRadius: 10,
    paddingVertical: 12,
    marginTop: 12,
  },
  calendarManageBtnText: {
    fontSize: 14,
    fontWeight: "bold",
    color: GREEN_DARK,
  },
  modeChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#d1d5db",
    alignItems: "center",
    backgroundColor: "#f9fafb",
  },
  modeChipActive: {
    backgroundColor: GREEN_DARK,
    borderColor: GREEN_DARK,
  },
  modeChipText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#374151",
  },
  modeChipTextActive: {
    color: WHITE,
  },
  dayChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#d1d5db",
    backgroundColor: "#f9fafb",
  },
  dayChipActive: {
    backgroundColor: GREEN_DARK,
    borderColor: GREEN_DARK,
  },
  dayChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#374151",
  },
  dayChipTextActive: {
    color: WHITE,
  },
  overrideListRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f9fafb",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 8,
    padding: 10,
    marginTop: 6,
  },
});
