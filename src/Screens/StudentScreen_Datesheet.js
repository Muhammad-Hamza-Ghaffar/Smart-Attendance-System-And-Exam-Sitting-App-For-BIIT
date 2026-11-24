import React, { useState, useCallback } from "react";
import { useFocusEffect } from "@react-navigation/native";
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
  Dimensions
} from "react-native";

import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Feather from 'react-native-vector-icons/Feather';

const { width } = Dimensions.get('window');
const moderateScale = (size, factor = 0.5) => size + ((width / 375 * size) - size) * factor;

const StudentScreen_Datesheet = ({ route, navigation }) => {
  const user = route.params?.user || { id: 1, name: "Muhammad Hamza" };
  const [open, setOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [studentInfo, setStudentInfo] = useState({
    StudentName: "Muhammad Hamza",
    RollNo: "BIIT-F22-3042",
    Program: "BSCS — 5th Semester",
    Section: "A",
    ExamSession: "Mid-Term — Oct 2026"
  });

  const [datesheet, setDatesheet] = useState([]);

  useFocusEffect(
    useCallback(() => {
      fetchDatesheetData();
      fetchNotifications();
    }, [user.id])
  );

  const fetchNotifications = async () => {
    try {
      const { fetchApi } = require('../services/api');
      const data = await fetchApi(`/api/student/${user.id}/notifications`);
      setNotifications(data);
    } catch (error) {
      console.error("Notif Error:", error);
    }
  };

  const fetchDatesheetData = async () => {
    try {
      setLoading(true);
      const { fetchApi } = require('../services/api');
      const data = await fetchApi(`/api/student/${user.id}/datesheet`);
      
      if (data) {
        setStudentInfo({
          StudentName: data.StudentName || "Muhammad Hamza",
          RollNo: data.RollNo || "BIIT-F22-3042",
          Program: data.Program || "BSCS — 5th Semester",
          Section: data.Section || "A",
          ExamSession: data.ExamSession || "Mid-Term — Oct 2026"
        });
        setDatesheet(data.Datesheet || []);
      }
    } catch (error) {
      console.log("Notifying datesheet fetch notice (using fallback):", error);
      // Fallback sample data if API fails or backend is restarting
      setDatesheet([
        { Id: 1, PaperName: "Data Structures", CourseCode: "CS-301", Date: "2026-10-02", Timing: "09:00 AM – 11:00 AM", Shift: "Morning", Venue: "LT-1", VenueType: "LT", Block: "Block-A", Invigilator: "Dr. Muhammad Asif", SeatNo: "A-12" },
        { Id: 2, PaperName: "Database Systems", CourseCode: "CS-302", Date: "2026-10-04", Timing: "09:00 AM – 11:00 AM", Shift: "Morning", Venue: "LT-2", VenueType: "LT", Block: "Block-B", Invigilator: "Dr. Sarah Ahmed", SeatNo: "B-07" },
        { Id: 3, PaperName: "Web Development", CourseCode: "CS-303", Date: "2026-10-06", Timing: "02:00 PM – 04:00 PM", Shift: "Evening", Venue: "CS-Lab", VenueType: "Lab", Block: "Block-A", Invigilator: "Mr. Ali Hassan", SeatNo: "C-03" },
        { Id: 4, PaperName: "Operating Systems", CourseCode: "CS-304", Date: "2026-10-08", Timing: "09:00 AM – 11:00 AM", Shift: "Morning", Venue: "LT-3", VenueType: "LT", Block: "Block-C", Invigilator: "Dr. Fatima Khan", SeatNo: "A-05" },
        { Id: 5, PaperName: "Software Engineering", CourseCode: "CS-305", Date: "2026-10-10", Timing: "02:00 PM – 04:00 PM", Shift: "Evening", Venue: "LT-5", VenueType: "LT", Block: "Block-B", Invigilator: "Mr. Ahmed Raza", SeatNo: "D-09" },
        { Id: 6, PaperName: "Data Structures", CourseCode: "CS-301", Date: "2026-12-05", Timing: "09:00 AM – 12:00 PM", Shift: "Morning", Venue: "LT-1", VenueType: "LT", Block: "Block-A", Invigilator: "Dr. Muhammad Asif", SeatNo: "A-12" }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const menuItems = [
    { title: "Today's Timetable", icon: "calendar-month-outline", type: "MaterialCommunityIcons", screen: 'StudentScreen1' },
    { title: "Week Timetable", icon: "calendar-outline", type: "Ionicons", screen: 'StudentScreen2' },
    { title: "Attendance", icon: "checklist", type: "MaterialIcons", screen: 'StudentScreen3_Attendance' },
    { title: "Datesheet", icon: "school-outline", type: "Ionicons", screen: 'StudentScreen_Datesheet' },
  ];

  const handleMenuNavigate = (screen) => {
    setOpen(false);
    if (screen === 'StudentScreen_Datesheet') return;
    navigation.navigate(screen, { user });
  };

  const renderMenuItem = (item) => {
    const isActive = item.screen === 'StudentScreen_Datesheet';
    const iconSize = moderateScale(22);
    const color = isActive ? "#0e7245" : "#fff";

    let iconElement = null;
    switch (item.type) {
      case "MaterialCommunityIcons":
        iconElement = <MaterialIcons name="calendar-today" size={iconSize} color={color} style={{ marginRight: 15 }} />;
        break;
      case "MaterialIcons":
        iconElement = <MaterialIcons name={item.icon} size={iconSize} color={color} style={{ marginRight: 15 }} />;
        break;
      case "Ionicons":
        iconElement = <Ionicons name={item.icon} size={iconSize} color={color} style={{ marginRight: 15 }} />;
        break;
      default:
        iconElement = <MaterialIcons name="list" size={iconSize} color={color} style={{ marginRight: 15 }} />;
    }

    if (isActive) {
      return (
        <View style={styles.activeMenuPill}>
          {iconElement}
          <Text style={styles.activeMenuText}>{item.title}</Text>
        </View>
      );
    }

    return (
      <View style={styles.menuRow}>
        {iconElement}
        <Text style={styles.menuText}>{item.title}</Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1a7a3c" />

      {/* ── HEADER ── */}
      <View style={styles.header}>
        <View style={styles.logoRow}>
          <Image source={require('../assets/images/logo_biit.jpg')} style={styles.logo} />
          <View>
            <Text style={styles.instituteName}>Barani Institute Of Information Technology</Text>
            <Text style={styles.portalText}>Attendance Portal</Text>
          </View>
        </View>
      </View>

      {/* ── DASHBOARD BAR ── */}
      <View style={styles.dashboardBarContainer}>
        <View style={styles.dashboardBar}>
          <Text style={styles.dashboardTitle}>Student Dashboard</Text>
          <View style={styles.headerIcons}>
            <TouchableOpacity
              style={styles.bellBtn}
              onPress={() => {
                setNotifOpen(!notifOpen);
                setOpen(false);
              }}
            >
              <MaterialIcons name="notifications-none" size={moderateScale(22)} color="#fff" />
              {notifications.length > 0 && (
                <View style={styles.badge}><Text style={styles.badgeText}>{notifications.length}</Text></View>
              )}
            </TouchableOpacity>
            <TouchableOpacity style={styles.logoutBtn} onPress={() => navigation.replace("Login")}>
              <MaterialIcons name="logout" size={moderateScale(20)} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuBtn} onPress={() => {
              setOpen(!open);
              setNotifOpen(false);
            }}>
              <Ionicons name={open ? "close" : "menu"} size={moderateScale(24)} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        {/* NOTIFICATION DROPDOWN */}
        {notifOpen && (
          <View style={styles.notifDropdown}>
            <View style={styles.notifHeader}>
              <Text style={styles.notifTitle}>Notifications</Text>
              <TouchableOpacity onPress={() => setNotifOpen(false)}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>

            <View style={styles.notifContent}>
              {notifications.length === 0 ? (
                <Text style={styles.notifEmpty}>No notifications.</Text>
              ) : (
                <>
                  <ScrollView style={{ maxHeight: 300 }}>
                    {notifications.map((notif, index) => (
                      <View key={index} style={[styles.notifCard, notif.Type === 'General' && { borderLeftWidth: 4, borderLeftColor: '#ef4444' }]}>
                        <View style={styles.notifCardRow}>
                          <MaterialIcons
                            name={notif.Type === 'General' ? "cancel" : (notif.Status === 'Approved' ? "check-circle" : notif.Status === 'Rejected' ? "error" : "info")}
                            size={28}
                            color={notif.Type === 'General' ? "#ef4444" : (notif.Status === 'Approved' ? "#22c55e" : notif.Status === 'Rejected' ? "#ef4444" : "#f59e0b")}
                            style={styles.notifIcon}
                          />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.notifCardTitle}>
                              {notif.Type === 'General' ? notif.Status : `Recheck ${notif.Status}`}
                            </Text>
                            <Text style={styles.notifCardSub}>{notif.Title}</Text>
                            <Text style={styles.notifCardDetail}>
                              {notif.Type === 'General' ? notif.Detail : `Attendance Date: ${notif.Detail}`}
                            </Text>
                            <Text style={styles.notifCardTime}>{new Date(notif.Date).toLocaleString()}</Text>
                          </View>
                        </View>
                      </View>
                    ))}
                  </ScrollView>
                  <TouchableOpacity
                    style={styles.clearBtn}
                    onPress={async () => {
                      try {
                        const { fetchApi } = require('../services/api');
                        await fetchApi(`/api/student/${user.id}/notifications/clear`, { method: 'POST' });
                        setNotifications([]);
                        setNotifOpen(false);
                      } catch (error) {
                        console.error("Failed to clear notifications:", error);
                      }
                    }}
                  >
                    <Text style={styles.clearBtnText}>Clear All Notifications</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        )}

        {/* DROPDOWN MENU */}
        {open && (
          <View style={styles.dropdown}>
            {menuItems.map((item, index) => (
              <TouchableOpacity
                key={index}
                style={[styles.menuItem, item.screen === 'StudentScreen_Datesheet' && styles.activeMenuItemWrapper]}
                onPress={() => handleMenuNavigate(item.screen)}
              >
                {renderMenuItem(item)}
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {/* ── MAIN CONTENT AREA ── */}
      <ScrollView style={styles.mainArea} contentContainerStyle={styles.scrollContent}>
        {/* Datesheet Section Header */}
        <View style={styles.sectionTitleRow}>
          <Feather name="book-open" size={24} color="#0e7245" style={{ marginRight: 10 }} />
          <Text style={styles.sectionTitle}>Datesheet</Text>
        </View>

        {/* Student Info Card */}
        <View style={styles.studentInfoCard}>
          <View style={styles.infoCol}>
            <Text style={styles.infoLabel}>Student Name</Text>
            <Text style={styles.infoVal}>{studentInfo.StudentName}</Text>
          </View>

          <View style={styles.infoCol}>
            <Text style={styles.infoLabel}>Roll No.</Text>
            <Text style={styles.infoVal}>{studentInfo.RollNo}</Text>
          </View>

          <View style={styles.infoCol}>
            <Text style={styles.infoLabel}>Program</Text>
            <Text style={styles.infoVal}>{studentInfo.Program}</Text>
          </View>

          <View style={styles.infoCol}>
            <Text style={styles.infoLabel}>Section</Text>
            <Text style={styles.infoVal}>{studentInfo.Section}</Text>
          </View>

          <View style={styles.infoCol}>
            <Text style={styles.infoLabel}>Exam Session</Text>
            <Text style={styles.infoVal}>{studentInfo.ExamSession}</Text>
          </View>
        </View>

        {/* Scroll Right Hint Banner */}
        <View style={styles.scrollHintBadge}>
          <Ionicons name="arrow-forward-circle-outline" size={16} color="#0e7245" style={{ marginRight: 6 }} />
          <Text style={styles.scrollHintText}>Swipe table right to view full details (Shift, Venue, Invigilator, Seat No.)</Text>
        </View>

        {/* Datesheet Table */}
        {loading ? (
          <ActivityIndicator size="large" color="#0e7245" style={{ marginTop: 40 }} />
        ) : (
          <ScrollView
            horizontal={true}
            showsHorizontalScrollIndicator={true}
            persistentScrollbar={true}
            nestedScrollEnabled={true}
            directionalLockEnabled={false}
            style={styles.tableScroll}
            contentContainerStyle={{ minWidth: 1020 }}
          >
            <View style={[styles.tableContainer, { minWidth: 1020 }]}>
              {/* Table Header */}
              <View style={styles.tableHeaderRow}>
                <Text style={[styles.thText, { width: 40 }]}>#</Text>
                <Text style={[styles.thText, { width: 160 }]}>Paper Name</Text>
                <Text style={[styles.thText, { width: 95 }]}>Course Code</Text>
                <Text style={[styles.thText, { width: 120 }]}>Date</Text>
                <Text style={[styles.thText, { width: 165 }]}>Timing</Text>
                <Text style={[styles.thText, { width: 105 }]}>Shift</Text>
                <Text style={[styles.thText, { width: 135 }]}>Venue</Text>
                <Text style={[styles.thText, { width: 145 }]}>Invigilator</Text>
                <Text style={[styles.thText, { width: 85 }]}>Seat No.</Text>
              </View>

              {/* Table Rows */}
              {datesheet.map((row, index) => (
                <View key={index} style={[styles.tableDataRow, index % 2 === 1 && { backgroundColor: '#fcfdfd' }]}>
                  {/* # */}
                  <Text style={[styles.tdText, { width: 40, color: '#64748b' }]}>{row.Id || index + 1}</Text>

                  {/* Paper Name */}
                  <View style={{ width: 160, paddingRight: 5 }}>
                    <Text style={styles.paperNameText}>{row.PaperName}</Text>
                  </View>

                  {/* Course Code */}
                  <View style={{ width: 95 }}>
                    <View style={styles.courseCodeBadge}>
                      <Text style={styles.courseCodeText}>{row.CourseCode}</Text>
                    </View>
                  </View>

                  {/* Date */}
                  <View style={{ width: 120, flexDirection: 'row', alignItems: 'center' }}>
                    <Feather name="calendar" size={14} color="#94a3b8" style={{ marginRight: 6 }} />
                    <Text style={styles.tdText}>{row.Date}</Text>
                  </View>

                  {/* Timing */}
                  <View style={{ width: 165, flexDirection: 'row', alignItems: 'center' }}>
                    <Feather name="clock" size={14} color="#94a3b8" style={{ marginRight: 6 }} />
                    <Text style={styles.tdText}>{row.Timing}</Text>
                  </View>

                  {/* Shift */}
                  <View style={{ width: 105 }}>
                    <View style={[styles.shiftBadge, row.Shift === 'Morning' ? styles.morningShift : styles.eveningShift]}>
                      <Text style={{ marginRight: 4, fontSize: 11 }}>{row.Shift === 'Morning' ? '☀️' : '🌙'}</Text>
                      <Text style={[styles.shiftBadgeText, row.Shift === 'Morning' ? styles.morningShiftText : styles.eveningShiftText]}>
                        {row.Shift}
                      </Text>
                    </View>
                  </View>

                  {/* Venue */}
                  <View style={{ width: 135 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Ionicons name="location-outline" size={15} color="#059669" style={{ marginRight: 4 }} />
                      <Text style={styles.venueTitleText}>{row.Venue}</Text>
                      <View style={[styles.venueTypeBadge, row.VenueType === 'Lab' ? styles.labBadge : styles.ltBadge]}>
                        <Text style={[styles.venueTypeText, row.VenueType === 'Lab' ? styles.labBadgeText : styles.ltBadgeText]}>
                          {row.VenueType || 'LT'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.blockSubtext}>{row.Block}</Text>
                  </View>

                  {/* Invigilator */}
                  <View style={{ width: 145, flexDirection: 'row', alignItems: 'center' }}>
                    <Feather name="user" size={14} color="#94a3b8" style={{ marginRight: 6 }} />
                    <Text style={styles.invigilatorText}>{row.Invigilator}</Text>
                  </View>

                  {/* Seat No. */}
                  <View style={{ width: 85 }}>
                    <View style={styles.seatBadge}>
                      <Text style={styles.seatBadgeText}>{row.SeatNo}</Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          </ScrollView>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0e7245' },
  header: { backgroundColor: '#1a7a3c', padding: 15, paddingTop: 40 },
  logoRow: { flexDirection: 'row', alignItems: 'center' },
  logo: { width: 45, height: 45, borderRadius: 22.5, backgroundColor: '#fff', marginRight: 12 },
  instituteName: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
  portalText: { color: '#fff', fontSize: 12, opacity: 0.9 },

  dashboardBarContainer: { backgroundColor: '#0e7245' },
  dashboardBar: {
    backgroundColor: '#0e7245',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  dashboardTitle: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  headerIcons: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  bellBtn: { backgroundColor: 'rgba(255,255,255,0.15)', padding: 8, borderRadius: 10, position: 'relative' },
  badge: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: '#dc2626',
    borderRadius: 10,
    width: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#0e7245',
    zIndex: 10
  },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },
  logoutBtn: { backgroundColor: '#dc2626', padding: 8, borderRadius: 10 },
  menuBtn: { backgroundColor: '#2a8c4a', padding: 8, borderRadius: 10 },

  notifDropdown: {
    position: 'absolute',
    top: 55,
    right: 10,
    width: '95%',
    backgroundColor: '#0e7245',
    borderRadius: 15,
    zIndex: 1000,
    elevation: 10,
    overflow: 'hidden',
  },
  notifHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#0e7245',
  },
  notifTitle: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  notifContent: { padding: 10, backgroundColor: '#0e7245' },
  notifCard: { backgroundColor: '#fff', borderRadius: 12, padding: 15, marginBottom: 10 },
  notifCardRow: { flexDirection: 'row', alignItems: 'flex-start' },
  notifIcon: { marginRight: 12, marginTop: 2 },
  notifCardTitle: { fontSize: 16, fontWeight: 'bold', color: '#1f2937', marginBottom: 4 },
  notifCardSub: { fontSize: 14, color: '#4b5563', marginBottom: 4 },
  notifCardDetail: { fontSize: 13, color: '#6b7280', marginBottom: 2 },
  notifCardTime: { fontSize: 11, color: '#9ca3af', marginTop: 4 },
  notifEmpty: { color: '#fff', textAlign: 'center', padding: 20, opacity: 0.8 },
  clearBtn: { padding: 12, alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.2)' },
  clearBtnText: { color: '#fff', fontSize: 14, fontWeight: 'bold' },

  dropdown: {
    backgroundColor: '#0e7245',
    marginHorizontal: 15,
    marginBottom: 15,
    borderRadius: 12,
    padding: 6,
    elevation: 5,
  },
  menuItem: { paddingVertical: 8, paddingHorizontal: 10 },
  activeMenuItemWrapper: { paddingVertical: 4 },
  menuRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  menuText: { color: '#fff', fontSize: 16, fontWeight: '500' },

  activeMenuPill: {
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  activeMenuText: { color: '#0e7245', fontSize: 16, fontWeight: 'bold' },

  mainArea: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    flex: 1,
  },
  scrollContent: { padding: 18, paddingBottom: 40 },

  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  sectionTitle: { fontSize: 22, fontWeight: 'bold', color: '#0f172a' },

  studentInfoCard: {
    backgroundColor: '#f4fbf7',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 20,
    gap: 12,
  },
  infoCol: { minWidth: '18%', flexGrow: 1 },
  infoLabel: { fontSize: 12, color: '#64748b', marginBottom: 4 },
  infoVal: { fontSize: 15, fontWeight: 'bold', color: '#0f172a' },

  scrollHintBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginBottom: 10,
  },
  scrollHintText: { fontSize: 12, color: '#047857', fontWeight: '600', flex: 1 },

  tableScroll: { borderRadius: 14, borderWidth: 1, borderColor: '#cbd5e1', overflow: 'hidden' },
  tableContainer: { backgroundColor: '#ffffff' },
  tableHeaderRow: {
    backgroundColor: '#0e7245',
    flexDirection: 'row',
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  thText: { color: '#ffffff', fontWeight: 'bold', fontSize: 13 },
  tableDataRow: {
    flexDirection: 'row',
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  tdText: { fontSize: 13, color: '#334155', fontWeight: '500' },
  paperNameText: { fontSize: 14, fontWeight: 'bold', color: '#0f172a' },

  courseCodeBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  courseCodeText: { color: '#15803d', fontWeight: 'bold', fontSize: 12 },

  shiftBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  morningShift: { backgroundColor: '#fef3c7' },
  morningShiftText: { color: '#d97706' },
  eveningShift: { backgroundColor: '#e0e7ff' },
  eveningShiftText: { color: '#4338ca' },
  shiftBadgeText: { fontWeight: '600', fontSize: 12 },

  venueTitleText: { fontSize: 13, fontWeight: 'bold', color: '#1e293b' },
  venueTypeBadge: {
    marginLeft: 5,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  ltBadge: { backgroundColor: '#dcfce7' },
  ltBadgeText: { color: '#16a34a', fontSize: 10, fontWeight: 'bold' },
  labBadge: { backgroundColor: '#f3e8ff' },
  labBadgeText: { color: '#7e22ce', fontSize: 10, fontWeight: 'bold' },
  blockSubtext: { fontSize: 11, color: '#94a3b8', marginTop: 2 },

  invigilatorText: { fontSize: 13, color: '#334155' },

  seatBadge: {
    backgroundColor: '#0e7245',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  seatBadgeText: { color: '#ffffff', fontWeight: 'bold', fontSize: 12 }
});

export default StudentScreen_Datesheet;
