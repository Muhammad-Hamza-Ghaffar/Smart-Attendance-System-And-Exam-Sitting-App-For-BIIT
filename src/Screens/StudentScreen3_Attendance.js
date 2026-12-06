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
  Dimensions,
  ActivityIndicator
} from "react-native";

import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Feather from 'react-native-vector-icons/Feather';

const { width, height } = Dimensions.get('window');
const scale = (size) => (width / 375) * size;
const verticalScale = (size) => (height / 812) * size;
const moderateScale = (size, factor = 0.5) => size + (scale(size) - size) * factor;

// ================= COURSE CARD =================
const CourseCard = ({ course, minPercentage = 75, onPress }) => {
  const percentage = ((course.attended / course.total) * 100).toFixed(1);
  const isLow = parseFloat(percentage) < minPercentage;

  const getStatusColor = (status) => {
    if (status === 'Present') return '#065f46';
    if (status === 'Absent') return '#dc2626';
    return '#6b7280';
  };

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.timetablecard,
        isLow && styles.lowCard,
        pressed && { opacity: 0.92 },
      ]}
    >
      <View style={{ margin: moderateScale(16) }}>
        <View style={styles.rowBetween}>
          <Text style={styles.title}>{course.title}</Text>
          <Ionicons name="chevron-forward" size={moderateScale(20)} color="#6b7280" />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: verticalScale(8), marginTop: verticalScale(2) }}>
          <Text style={[styles.teacher, { flex: 1, marginRight: scale(8), marginBottom: 0, marginTop: 0 }]}>{course.teacher}</Text>
          {course.sessionName ? (
            <View style={{ backgroundColor: '#e0e7ff', paddingHorizontal: scale(8), paddingVertical: verticalScale(2), borderRadius: scale(10), flexShrink: 0 }}>
              <Text style={{ fontSize: moderateScale(11), fontWeight: '600', color: '#3730a3' }}>{course.sessionName}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.rowBetween}>
          <Text style={styles.classText}>
            {course.attended} / {course.total} classes
          </Text>
          <Text style={[styles.percentage, { color: isLow ? "#dc2626" : "#065f46" }]}>
            {percentage}%
          </Text>
        </View>

        <View style={styles.progressBg}>
          <View
            style={[
              styles.progressFill,
              { width: `${percentage}%`, backgroundColor: isLow ? "#dc2626" : "#065f46" }
            ]}
          />
        </View>

        <View style={styles.lastSessionContainer}>
          {course.lastLecture && (
            <View style={styles.sessionRow}>
              <Text style={styles.sessionLabel}>Last Lecture: </Text>
              <Text style={styles.sessionDate}>{course.lastLecture.date}</Text>
              <View style={[styles.statusBadge, { backgroundColor: getStatusColor(course.lastLecture.status) }]}>
                <Text style={styles.statusBadgeText}>{course.lastLecture.status.charAt(0)}</Text>
              </View>
            </View>
          )}
        </View>

        {isLow && (
          <View style={styles.warningRow}>
            <Feather name="alert-circle" size={moderateScale(16)} color="#dc2626" />
            <Text style={styles.warningText}>Below {minPercentage}% - Action Required</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
};


// ================= MAIN SCREEN =================
const StudentScreen3_Attendance = ({ route, navigation }) => {
  const user = route.params?.user || { id: 1 };
  const [open, setOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);

  const [courses, setCourses] = useState([]);
  const [minPercentage, setMinPercentage] = useState(75);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [user.id])
  );

  const fetchData = async () => {
    try {
      setLoading(true);
      const { fetchApi } = require('../services/api');
      
      // Fetch Attendance & Required Threshold
      const [records, thresholdRes] = await Promise.all([
        fetchApi(`/api/attendance/student/${user.id}`),
        fetchApi('/api/settings/attendance-threshold').catch(() => null),
      ]);
      if (thresholdRes && typeof thresholdRes.minPercentage === 'number') {
        setMinPercentage(thresholdRes.minPercentage);
      }
      const courseMap = {};
      
      records.forEach(r => {
         if (!courseMap[r.Subject]) {
             courseMap[r.Subject] = {
                 title: r.Subject,
                 sessionName: r.SessionName || r.session_name || '',
                 teacherMap: {}, // Map of role -> teacher name
                 attended: 0,
                 total: 0,
                 lastLecture: { date: r.Date, status: r.Status }
             };
         }
         
         // Determine role (Lecture vs Lab) from SlotType, SecName, Venue, or Subject
         const isLab = r.SlotType === 'Lab' ||
           (r.SecName || '').toLowerCase().includes('lab') ||
           (r.Venue || '').toLowerCase().includes('lab') ||
           (r.Subject || '').toLowerCase().includes('lab');
         const role = isLab ? 'Lab' : 'Lecture';
         courseMap[r.Subject].teacherMap[role] = r.Teacher;

         courseMap[r.Subject].total += 1;
         if (r.Status === 'Present') {
             courseMap[r.Subject].attended += 1;
         }
         
         if (new Date(r.Date) > new Date(courseMap[r.Subject].lastLecture.date)) {
             courseMap[r.Subject].lastLecture = { date: r.Date, status: r.Status };
         }
      });
      
      const formattedCourses = Object.values(courseMap).map(c => {
          // Combine teachers into a string like "Lec: John, Lab: Doe" or just "John"
          const teacherInfo = Object.entries(c.teacherMap)
              .map(([role, name]) => `${role}: ${name}`)
              .join(' | ');

          return {
             ...c,
             teacher: teacherInfo || 'Unknown Teacher',
             lastLecture: {
                 ...c.lastLecture,
                 date: new Date(c.lastLecture.date).toLocaleDateString()
             }
          };
      });
      setCourses(formattedCourses);

      // Fetch Notifications
      const notifs = await fetchApi(`/api/student/${user.id}/notifications`);
      setNotifications(notifs);

    } catch (error) {
      console.error("Failed to fetch student attendance data:", error);
    } finally {
      setLoading(false);
    }
  };

  const menuItems = [
    { title: "Today's Timetable", icon: "calendar-month-outline", type: "MaterialCommunityIcons", screen: "StudentScreen1" },
    { title: "Week Timetable", icon: "calendar-outline", type: "Ionicons", screen: "StudentScreen2" },
    { title: "Attendance", icon: "checklist", type: "MaterialIcons", screen: "StudentScreen3_Attendance" },
  ];

  const handleMenuNavigate = (screen) => {
    setOpen(false);
    if (screen === 'StudentScreen3_Attendance') return;
    navigation.navigate(screen, { user });
  };

  const renderIcon = (item) => {
    const isActive = item.screen === 'StudentScreen3_Attendance';
    const size = moderateScale(22);
    const color = isActive ? "#0e7245" : "#fff";
    switch (item.type) {
      case "MaterialCommunityIcons":
        return <MaterialCommunityIcons name={item.icon} size={size} color={color} style={{ marginRight: moderateScale(14) }} />;
      case "MaterialIcons":
        return <MaterialIcons name={item.icon} size={size} color={color} style={{ marginRight: moderateScale(14) }} />;
      case "Ionicons":
        return <Ionicons name={item.icon} size={size} color={color} style={{ marginRight: moderateScale(14) }} />;
      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1a7a3c" />

      {/* HEADER */}
      <View style={styles.headerContainer}>
        <View style={styles.logoWrapper}>
          <Image
            source={require('../assets/images/logo_biit.jpg')}
            style={styles.logo}
            resizeMode="contain"
          />
          <View style={styles.textContainer}>
            <Text style={styles.instituteName}>
              Barani Institute Of Information Technology
            </Text>
            <Text style={styles.attendancePortal}>Attendance Portal</Text>
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* GREEN DASHBOARD BAR */}
        <View style={styles.menubackground}>
          <View style={styles.topRow}>
            <Text style={styles.dashboardText}>Student Dashboard</Text>

            <View style={styles.actionButtons}>
              <TouchableOpacity
                style={styles.iconButton}
                onPress={() => {
                  setNotifOpen(!notifOpen);
                  setOpen(false);
                }}
                activeOpacity={0.8}
              >
                <Ionicons name="notifications-outline" size={moderateScale(22)} color="#fff" />
                {!!notifications.length && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{notifications.length}</Text>
                  </View>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.logoutButton}
                onPress={() => navigation.replace("Login")}
                activeOpacity={0.8}
              >
                <MaterialIcons name="logout" size={moderateScale(20)} color="#fff" />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setOpen(!open)}
                activeOpacity={0.8}
              >
                <View style={styles.hamburger}>
                  <View style={styles.line} />
                  <View style={styles.line} />
                  <View style={styles.line} />
                </View>
              </TouchableOpacity>
            </View>
          </View>

          {/* DROPDOWN MENU */}
          {open && (
            <View style={styles.dropdown}>
              {menuItems.map((item, index) => {
                const isActive = item.screen === 'StudentScreen3_Attendance';
                return (
                  <Pressable
                    key={index}
                    style={({ pressed }) => [styles.menuItem, isActive && styles.activeMenuItemPill, pressed && styles.menuItemHover]}
                    onPress={() => handleMenuNavigate(item.screen)}
                  >
                    <View style={styles.menuRow}>
                      {renderIcon(item)}
                      <Text style={[styles.menuText, isActive && styles.activeMenuText]}>{item.title}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}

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

        </View>

        {/* WHITE CARD BODY */}
        <View style={styles.card}>
          <View style={styles.DateHeader}>
            <Text style={styles.DateTitle}>Course Attendance Overview</Text>
          </View>

          {loading ? (
             <ActivityIndicator size="large" color="#1a7a3c" style={{ marginTop: 40 }} />
          ) : courses.length === 0 ? (
             <Text style={{textAlign: 'center', marginTop: 20}}>No attendance records found.</Text>
          ) : courses.map((course, index) => (
            <CourseCard 
              key={index} 
              course={course} 
              minPercentage={minPercentage}
              onPress={() => navigation.navigate("StudentScreen4_AttendanceDetails", { 
                course, 
                user 
              })} 
            />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#176734' },
  headerContainer: { width: '100%', backgroundColor: '#1a7a3c', paddingHorizontal: width * 0.04, paddingVertical: verticalScale(10), marginTop:50 },
  logoWrapper: { flexDirection: 'row', alignItems: 'center' },
  logo: { width: moderateScale(42), height: moderateScale(42), borderRadius: moderateScale(21), backgroundColor: '#fff', marginRight: moderateScale(10) },
  textContainer: { flex: 1 },
  instituteName: { fontSize: moderateScale(13), fontWeight: 'bold', color: '#fff' },
  attendancePortal: { fontSize: moderateScale(11), color: '#fff', fontWeight: '600', marginTop: 2 },
  scrollView: { flex: 1 },
  scrollContent: { paddingBottom: verticalScale(30) },
  menubackground: { backgroundColor: '#0e7245', paddingHorizontal: width * 0.05, paddingTop: verticalScale(14), paddingBottom: verticalScale(18) },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dashboardText: { fontSize: moderateScale(19), fontWeight: 'bold', color: '#fff' },
  actionButtons: { flexDirection: 'row', alignItems: 'center', gap: moderateScale(8) },
  iconButton: { backgroundColor: '#2a8c4a', padding: moderateScale(9), borderRadius: moderateScale(8), position: 'relative' },
  badge: { position: 'absolute', top: -4, right: -4, backgroundColor: '#dc2626', borderRadius: 8, minWidth: 16, height: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  badgeText: { color: '#fff', fontSize: moderateScale(9), fontWeight: 'bold' },
  logoutButton: { backgroundColor: '#dc2626', padding: moderateScale(9), borderRadius: moderateScale(8) },
  hamburger: { backgroundColor: '#2a8c4a', padding: moderateScale(9), borderRadius: moderateScale(8) },
  line: { width: moderateScale(22), height: 3, backgroundColor: '#fff', marginVertical: 2, borderRadius: 2 },
  dropdown: { backgroundColor: '#2a8c4a', borderRadius: moderateScale(10), marginTop: verticalScale(10), paddingVertical: verticalScale(6), elevation: 6 },
  menuItem: { paddingVertical: verticalScale(11), paddingHorizontal: width * 0.04, borderRadius: moderateScale(8) },
  activeMenuItemPill: { backgroundColor: '#ffffff', borderRadius: moderateScale(10), paddingVertical: verticalScale(10), marginVertical: 2 },
  menuItemHover: { backgroundColor: '#1c7a3e' },
  menuRow: { flexDirection: 'row', alignItems: 'center' },
  menuText: { color: '#fff', fontSize: moderateScale(16) },
  activeMenuText: { color: '#0e7245', fontWeight: 'bold' },

  notifDropdown: { position: 'absolute', top: verticalScale(55), right: width * 0.05, width: '90%', backgroundColor: '#0e7245', borderRadius: moderateScale(15), zIndex: 1000, elevation: 10, overflow: 'hidden' },
  notifHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: moderateScale(15), backgroundColor: '#0e7245' },
  notifTitle: { color: '#fff', fontSize: moderateScale(18), fontWeight: 'bold' },
  notifContent: { padding: moderateScale(10), backgroundColor: '#0e7245' },
  notifCard: { backgroundColor: '#fff', borderRadius: moderateScale(12), padding: moderateScale(15), marginBottom: moderateScale(10) },
  notifCardRow: { flexDirection: 'row', alignItems: 'flex-start' },
  notifIcon: { marginRight: moderateScale(12), marginTop: 2 },
  notifCardTitle: { fontSize: moderateScale(16), fontWeight: 'bold', color: '#1f2937', marginBottom: 4 },
  notifCardSub: { fontSize: moderateScale(14), color: '#4b5563', marginBottom: 4 },
  notifCardDetail: { fontSize: moderateScale(13), color: '#6b7280', marginBottom: 2 },
  notifCardTime: { fontSize: moderateScale(11), color: '#9ca3af', marginTop: 4 },
  notifEmpty: { color: '#fff', textAlign: 'center', padding: moderateScale(20), opacity: 0.8 },
  clearBtn: { padding: moderateScale(12), alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.2)' },
  clearBtnText: { color: '#fff', fontSize: moderateScale(14), fontWeight: 'bold' },

  card: { backgroundColor: '#fff', borderTopLeftRadius: moderateScale(20), borderTopRightRadius: moderateScale(20), paddingHorizontal: width * 0.05, paddingTop: verticalScale(16), paddingBottom: verticalScale(20), minHeight: height * 0.6 },
  DateHeader: { marginBottom: verticalScale(8) },
  DateTitle: { fontSize: moderateScale(20), fontWeight: 'bold', color: '#111' },
  timetablecard: { backgroundColor: "#def9e374", marginTop: verticalScale(10), borderColor: "#0e7245", borderWidth: 1, borderRadius: moderateScale(12) },
  lowCard: { backgroundColor: "#fdecea", borderColor: "#dc2626" },
  title: { fontSize: moderateScale(18), fontWeight: "bold", color: '#111', flex: 1 },
  teacher: { fontSize: moderateScale(14), color: "#6b7280", marginBottom: verticalScale(8), marginTop: verticalScale(2) },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  classText: { fontSize: moderateScale(14), color: "#374151" },
  percentage: { fontSize: moderateScale(18), fontWeight: "bold" },
  progressBg: { height: 8, backgroundColor: "#d1d5db", borderRadius: 10, marginTop: verticalScale(8), overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 10 },
  lastSessionContainer: { marginTop: verticalScale(10), gap: verticalScale(5) },
  sessionRow: { flexDirection: 'row', alignItems: 'center' },
  sessionLabel: { fontSize: moderateScale(13), color: '#374151', fontWeight: '500' },
  sessionDate: { fontSize: moderateScale(13), color: '#374151', flex: 1 },
  statusBadge: { borderRadius: moderateScale(4), paddingHorizontal: moderateScale(7), paddingVertical: 2, minWidth: moderateScale(22), alignItems: 'center' },
  statusBadgeText: { color: '#fff', fontSize: moderateScale(12), fontWeight: 'bold' },
  warningRow: { flexDirection: "row", alignItems: "center", marginTop: verticalScale(8) },
  warningText: { marginLeft: moderateScale(5), color: "#dc2626", fontSize: moderateScale(13) },
});

export default StudentScreen3_Attendance;