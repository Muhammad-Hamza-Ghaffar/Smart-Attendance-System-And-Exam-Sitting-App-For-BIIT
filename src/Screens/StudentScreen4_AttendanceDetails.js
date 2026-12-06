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
  ActivityIndicator,
  Alert,
  Platform,
} from "react-native";

import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import MaterialIcons from "react-native-vector-icons/MaterialIcons";
import Ionicons from "react-native-vector-icons/Ionicons";

// ================= SESSION CARD =================
const SessionCard = ({ session, onRecheck }) => {
  const isAbsent = session.status === "Absent" || session.status === "A";

  return (
    <View style={[styles.sessionCard, isAbsent ? styles.sessionCardAbsent : styles.sessionCardPresent]}>
      <View style={styles.sessionInfoRow}>
        <View style={styles.sessionTextRow}>
          <Text style={styles.sessionDate}>{session.date}</Text>
          <Text style={styles.sessionDot}> • </Text>
          <Text style={styles.sessionRole}>{session.role}</Text>
          <Text style={styles.sessionDot}> • </Text>
          <Text style={styles.sessionTeacher}>{session.teacher}</Text>
          {session.sessionName ? (
            <>
              <Text style={styles.sessionDot}> • </Text>
              <Text style={[styles.sessionRole, { color: '#4f46e5' }]}>{session.sessionName}</Text>
            </>
          ) : null}
        </View>
        <View style={styles.sessionRight}>
          {isAbsent && (
            <TouchableOpacity
              style={styles.recheckBtn}
              onPress={() => onRecheck(session)}
            >
              <Text style={styles.recheckBtnText}>Recheck</Text>
            </TouchableOpacity>
          )}
          <Text style={[styles.statusText, isAbsent ? styles.absentText : styles.presentText]}>
            {isAbsent ? "A" : "P"}
          </Text>
        </View>
      </View>
    </View>
  );
};

// ================= MAIN SCREEN =================
const StudentScreen4_AttendanceDetails = ({ route, navigation }) => {
  const { course, user } = route.params || {};
  const [activePanel, setActivePanel] = useState(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      fetchSessionData();
      loadNotifications();
    }, [user?.id, course?.title])
  );

  const loadNotifications = async () => {
    try {
      const { fetchApi } = require("../services/api");
      const data = await fetchApi(`/api/student/${user?.id}/notifications`);
      setNotifications(data);
    } catch (error) {
      console.error("Notif Error:", error);
    }
  };

  const handleClearNotifications = async () => {
    try {
      const { fetchApi } = require("../services/api");
      await fetchApi(`/api/student/${user?.id}/notifications/clear`, { method: "POST" });
      setNotifications([]);
    } catch (error) {
      console.error("Clear Notif Error:", error);
    }
  };

  const fetchSessionData = async () => {
    try {
      setLoading(true);
      const { fetchApi } = require("../services/api");
      if (!user?.id) { setSessions([]); setLoading(false); return; }
      const data = await fetchApi(`/api/attendance/student/${user.id}`);

      const courseSessions = data
        .filter(s => s.Subject === course?.title)
        .map(s => {
          const isLab = s.SlotType === 'Lab' ||
            (s.SecName || '').toLowerCase().includes('lab') ||
            (s.Venue || '').toLowerCase().includes('lab') ||
            (s.Subject || '').toLowerCase().includes('lab');
          return {
            attId: s.AttId,
            date: new Date(s.Date).toISOString().split('T')[0],
            day: new Date(s.Date).toLocaleDateString('en-US', { weekday: 'long' }),
            time: (s.Time && s.Time.trim()) ? s.Time.trim() : "09:00 AM",
            status: s.Status,
            role: isLab ? 'Lab' : 'Lecture',
            teacher: s.Teacher,
            venue: s.Venue || '',
            sessionName: s.SessionName || s.session_name || ''
          };
        })
        .sort((a, b) => new Date(b.date) - new Date(a.date));

      setSessions(courseSessions);
    } catch (error) {
      console.error("Failed to fetch session details:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleRecheck = async (session) => {
    const today = new Date();
    const sessionDate = new Date(session.date);
    const diffTime = Math.abs(today - sessionDate);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
    if (diffDays > 7) {
      Alert.alert("Notice", "You can only request a recheck within 7 days of the class.");
      return;
    }

    try {
      const { fetchApi } = require("../services/api");
      await fetchApi("/api/request/submit", {
        method: "POST",
        body: JSON.stringify({
          AttId: session.attId,
          Sid: user?.id
        })
      });
      Alert.alert("Success", "Recheck request submitted successfully.");
    } catch (error) {
      Alert.alert("Notice", error.message || "Request already submitted.");
    }
  };

  const togglePanel = (panel) =>
    setActivePanel((prev) => (prev === panel ? null : panel));

  const menuItems = [
    { title: "Today's Timetable", icon: "calendar-month-outline", type: "MaterialCommunityIcons", screen: "StudentScreen1" },
    { title: "Week Timetable", icon: "calendar-outline", type: "Ionicons", screen: "StudentScreen2" },
    { title: "Attendance", icon: "checklist", type: "MaterialIcons", screen: "StudentScreen3_Attendance" },
  ];

  const handleMenuNavigate = (screen) => {
    setActivePanel(null);
    navigation.navigate(screen, { user });
  }

  const renderIcon = (item) => {
    const size = 24;
    const color = "#fff";
    switch (item.type) {
      case "MaterialCommunityIcons":
        return <MaterialCommunityIcons name={item.icon} size={size} color={color} style={styles.menuIcon} />;
      case "MaterialIcons":
        return <MaterialIcons name={item.icon} size={size} color={color} style={styles.menuIcon} />;
      case "Ionicons":
        return <Ionicons name={item.icon} size={size} color={color} style={styles.menuIcon} />;
      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#176734" />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* ── HEADER ── */}
        <View style={styles.headerContainer}>
          <View style={styles.logoWrapper}>
            <Image
              source={require("../assets/images/logo_biit.jpg")}
              style={styles.logo}
            />
            <View style={styles.textContainer}>
              <Text style={styles.instituteName}>
                Barani Institute Of Information Technology
              </Text>
              <Text style={styles.attendancePortal}>Attendance Portal</Text>
            </View>
          </View>
        </View>

        {/* ── MAIN CARD ── */}
        <View style={styles.card}>

          {/* Top green bar */}
          <View style={styles.menuBackground}>
            <View style={styles.topRow}>
              <Text style={styles.dashboardText}>Student Dashboard</Text>

              <View style={styles.topIconsRow}>
                <TouchableOpacity
                  style={styles.iconButton}
                  onPress={() => {
                    setNotifOpen(!notifOpen);
                    setActivePanel(null);
                  }}
                >
                  <MaterialCommunityIcons name="bell-outline" size={22} color="#fff" />
                  {!!notifications.length && <View style={styles.notifBadge} />}
                </TouchableOpacity>

                <TouchableOpacity style={styles.logoutButton} onPress={() => navigation.replace("Login")}>
                  <MaterialIcons name="logout" size={22} color="#fff" />
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.hamburger}
                  onPress={() => togglePanel("menu")}
                >
                  <View style={styles.line} />
                  <View style={styles.line} />
                  <View style={styles.line} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Notification Dropdown */}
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
                        onPress={handleClearNotifications}
                      >
                        <Text style={styles.clearBtnText}>Clear All Notifications</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              </View>
            )}

            {/* Menu Dropdown */}
            {activePanel === "menu" && (
              <View style={styles.dropdown}>
                {menuItems.map((item, index) => (
                  <TouchableOpacity key={index} style={styles.menuItem} onPress={() => {
                    setActivePanel(null);
                    setNotifOpen(false);
                    navigation.navigate(item.screen, { user });
                  }}>
                    <View style={styles.menuRow}>
                      {renderIcon(item)}
                      <Text style={styles.menuText}>{item.title}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          {/* Content */}
          <View style={styles.cardContent}>
            <TouchableOpacity style={styles.backRow} onPress={() => navigation.goBack()}>
              <Ionicons name="chevron-back" size={22} color="#0e7245" />
              <Text style={styles.backText}>Back to Courses</Text>
            </TouchableOpacity>

            <Text style={styles.pageTitle}>Attendance Details</Text>
            <Text style={styles.courseSubtitle}>{course?.title}</Text>

            {loading ? (
              <ActivityIndicator size="large" color="#176734" style={{ marginTop: 40 }} />
            ) : (
              sessions.map((session, index) => (
                <SessionCard
                  key={index}
                  session={session}
                  onRecheck={handleRecheck}
                />
              ))
            )}
          </View>

        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default StudentScreen4_AttendanceDetails;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#176734",
  },
  scrollContent: {
    alignItems: "center",
    paddingBottom: 40,
  },
  headerContainer: {
    width: "100%",
    backgroundColor: "#1c7a3e",
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 28) + 18 : 44,
    paddingBottom: 18,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  logoWrapper: {
    flexDirection: "row",
    alignItems: "center",
  },
  logo: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#fff",
    marginRight: 15,
  },
  textContainer: { flex: 1 },
  instituteName: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#ffffff",
    fontFamily: "TimesNewRoman",
  },
  attendancePortal: {
    fontSize: 14,
    color: "#ffffff",
    opacity: 0.9,
    fontWeight: "500",
  },
  card: {
    width: "94%",
    backgroundColor: "#fff",
    borderRadius: 20,
    marginTop: 12,
    overflow: "hidden",
    elevation: 8,
    minHeight: 500,
  },
  menuBackground: {
    backgroundColor: "#0e7245",
    paddingVertical: 15,
    paddingHorizontal: 20,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dashboardText: {
    fontSize: 18,
    fontWeight: "bold",
    color: "white",
  },
  topIconsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconButton: {
    backgroundColor: "rgba(255,255,255,0.15)",
    padding: 8,
    borderRadius: 10,
  },
  notifBadge: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ef4444',
  },
  logoutButton: {
    backgroundColor: "#dc2626",
    padding: 8,
    borderRadius: 10,
  },
  hamburger: {
    backgroundColor: "rgba(255,255,255,0.15)",
    padding: 8,
    borderRadius: 10,
  },
  line: {
    width: 22,
    height: 2,
    backgroundColor: "#fff",
    marginVertical: 2.5,
  },

  dropdown: {
    backgroundColor: "#1c7a3e",
    borderRadius: 12,
    marginTop: 15,
    padding: 10,
    elevation: 4,
  },
  menuItem: { padding: 15 },
  menuRow: { flexDirection: "row", alignItems: "center" },
  menuIcon: { marginRight: 15 },
  menuText: { color: "#fff", fontSize: 16, fontWeight: "500" },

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
  notifTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  notifContent: {
    padding: 10,
    backgroundColor: '#0e7245',
  },
  notifCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginBottom: 10,
  },
  notifCardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  notifIcon: {
    marginRight: 12,
    marginTop: 2,
  },
  notifCardTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 4,
  },
  notifCardSub: {
    fontSize: 14,
    color: '#4b5563',
    marginBottom: 4,
  },
  notifCardDetail: {
    fontSize: 13,
    color: '#6b7280',
    marginBottom: 2,
  },
  notifCardTime: {
    fontSize: 11,
    color: '#9ca3af',
    marginTop: 4,
  },
  notifEmpty: {
    color: '#fff',
    textAlign: 'center',
    padding: 20,
    opacity: 0.8,
  },
  clearBtn: {
    padding: 12,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.2)',
  },
  clearBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },

  cardContent: {
    padding: 20,
  },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  backText: {
    fontSize: 18,
    color: "#0e7245",
    fontWeight: "bold",
    marginLeft: 5,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 20,
  },
  courseSubtitle: {
    fontSize: 16,
    color: "#6b7280",
    marginBottom: 20,
    fontWeight: "500",
  },

  sessionCard: {
    borderWidth: 1.5,
    borderRadius: 15,
    padding: 15,
    marginBottom: 12,
  },
  sessionCardPresent: {
    backgroundColor: "#f0fdf4",
    borderColor: "#0e7245",
  },
  sessionCardAbsent: {
    backgroundColor: "#fff5f5",
    borderColor: "#dc2626",
  },
  sessionInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sessionTextRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    flex: 1,
    flexShrink: 1,
    marginRight: 10,
  },
  sessionDate: { fontSize: 13.5, fontWeight: "bold", color: "#374151" },
  sessionDot: { color: "#9ca3af", marginHorizontal: 1, fontSize: 14 },
  sessionRole: { fontSize: 12.5, color: "#0e7245", fontWeight: "600" },
  sessionTeacher: { fontSize: 12, color: "#6b7280", fontStyle: "italic" },

  sessionRight: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 0,
    gap: 8,
  },
  recheckBtn: {
    backgroundColor: "#e0e7ff",
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 12,
    marginLeft: 4,

  },
  recheckBtnText: {
    color: "#4f46e5",
    fontSize: 10,
    fontWeight: "bold",
  },
  statusText: { fontSize: 18, fontWeight: "bold" },
  presentText: { color: "#0e7245" },
  absentText: { color: "#dc2626" },
});