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
  ActivityIndicator
} from "react-native";
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Feather from 'react-native-vector-icons/Feather';
import Icon from 'react-native-vector-icons/FontAwesome';

const StudentScreen2 = ({ route, navigation }) => {
  const user = route.params?.user || { id: 1 };
  const [activePanel, setActivePanel] = useState(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);

  const [timetable, setTimetable] = useState({
      Monday: [], Tuesday: [], Wednesday: [], Thursday: [], Friday: [], Saturday: [], Sunday: []
  });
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
      
      // Fetch Timetable
      const data = await fetchApi(`/api/student/${user.id}/timetable`);
      const grouped = {
        Monday: [], Tuesday: [], Wednesday: [], Thursday: [], Friday: [], Saturday: [], Sunday: []
      };
      const { sortTimetableByTime } = require('../services/api');
      (Array.isArray(data) ? data : []).forEach(item => {
         const dayKey = (item.Day || '').trim();
         const matchDay = Object.keys(grouped).find(k => k.toLowerCase() === dayKey.toLowerCase());
         if (matchDay) {
             grouped[matchDay].push(item);
         }
      });
      Object.keys(grouped).forEach(d => {
         grouped[d] = sortTimetableByTime(grouped[d]);
      });
      setTimetable(grouped);

      // Fetch Notifications
      const notifs = await fetchApi(`/api/student/${user.id}/notifications`);
      setNotifications(notifs);

    } catch (error) {
      console.error("Failed to fetch student data:", error);
    } finally {
      setLoading(false);
    }
  };

  const togglePanel = (panel) => {
    setActivePanel(prev => prev === panel ? null : panel);
  };

  const menuItems = [
    { title: "Today's Timetable", icon: "calendar-month-outline", type: "MaterialCommunityIcons", screen: 'StudentScreen1' },
    { title: "Week Timetable", icon: "calendar-outline", type: "Ionicons", screen: 'StudentScreen2' },
    { title: "Attendance", icon: "checklist", type: "MaterialIcons", screen: 'StudentScreen3_Attendance' },
    { title: "Datesheet", icon: "school-outline", type: "Ionicons", screen: 'StudentScreen_Datesheet' },
  ];

  const handleMenuNavigate = (screen) => {
    setActivePanel(null);
    if (screen === 'StudentScreen2') return;
    navigation.navigate(screen, { user });
  };

  const renderIcon = (item) => {
    const isActive = item.screen === 'StudentScreen2';
    const size = 24;
    const color = isActive ? "#0e7245" : "#fff";
    switch (item.type) {
      case "MaterialCommunityIcons": return <MaterialCommunityIcons name={item.icon} size={size} color={color} style={{ marginRight: 15 }} />;
      case "MaterialIcons": return <MaterialIcons name={item.icon} size={size} color={color} style={{ marginRight: 15 }} />;
      case "Ionicons": return <Ionicons name={item.icon} size={size} color={color} style={{ marginRight: 15 }} />;
      default: return null;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={"light-content"} backgroundColor="#176734" />
      <ScrollView contentContainerStyle={{ alignItems: 'center', paddingBottom: 40 }}>

          {/* Header */}
          <View style={styles.headerContainer}>
            <View style={styles.logoWrapper}>
              <Image
                source={require('../assets/images/logo_biit.jpg')}
                style={styles.logo}
              />
              <View style={styles.textContainer}>
                <Text style={styles.instituteName}>Barani Institute Of Information Technology</Text>
                <Text style={styles.attendancePortal}>Attendance Portal</Text>
              </View>
            </View>
          </View>

          {/* Card */}
          <View style={styles.card}>
            <View style={styles.menubackground}>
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
                    <MaterialCommunityIcons name="bell-outline" size={20} color="#fff" />
                    {!!notifications.length && <View style={styles.badge}><Text style={styles.badgeText}>{notifications.length}</Text></View>}
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.logoutButton} onPress={() => navigation.replace("Login")}>
                    <MaterialIcons name="logout" size={20} color="#fff" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => togglePanel("menu")}>
                    <View style={styles.hamburger}>
                      <View style={styles.line}></View>
                      <View style={styles.line}></View>
                      <View style={styles.line}></View>
                    </View>
                  </TouchableOpacity>
                </View>
              </View>

              {activePanel === "menu" && (
                <View style={styles.dropdown}>
                  {menuItems.map((item, index) => {
                    const isActive = item.screen === 'StudentScreen2';
                    return (
                      <TouchableOpacity key={index} style={[styles.menuItem, isActive && styles.activeMenuItemPill]} onPress={() => handleMenuNavigate(item.screen)}>
                        <View style={styles.menuRow}>
                          {renderIcon(item)}
                          <Text style={[styles.menuText, isActive && styles.activeMenuText]}>{item.title}</Text>
                        </View>
                      </TouchableOpacity>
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

            <View style={styles.cardContent}>
                <View style={styles.DateHeader}>
                  <MaterialCommunityIcons name="calendar-blank-outline" color="#176734" size={32} />
                  <Text style={styles.DateTitle}>Weekly Timetable</Text>
                </View>

                {loading ? (
                    <ActivityIndicator size="large" color="#176734" style={{ marginTop: 40 }} />
                ) : (
                    ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map(day => (
                        timetable[day] && timetable[day].length > 0 && (
                            <View key={day} style={styles.daySection}>
                                <View style={styles.dayHeader}>
                                    <Text style={styles.dayHeaderText}>{day}</Text>
                                </View>
                                {timetable[day].map((item, index) => {
                                    const isCombine = item.IsCombineTeachers || (item.TeacherName && (item.TeacherName.includes('&') || item.TeacherName.includes(',')));
                                    const isLab = item.Room?.toLowerCase().includes('lab');

                                    return (
                                        <View key={index} style={[styles.timetablecard, isCombine && styles.timetablecardCombine]}>
                                            <View style={styles.cardTopRow}>
                                                <Text style={[styles.subjectText, { flex: 1, marginRight: 8 }]} numberOfLines={2}>{item.Subject}</Text>
                                                {isCombine ? (
                                                    <View style={styles.combineBadge}>
                                                        <Ionicons name="people" size={11} color="#047857" style={{ marginRight: 3 }} />
                                                        <Text style={styles.combineBadgeText}>Combine</Text>
                                                    </View>
                                                ) : (
                                                    <View style={styles.singleBadge}>
                                                        <Ionicons name="person" size={10} color="#6b7280" style={{ marginRight: 2 }} />
                                                        <Text style={styles.singleBadgeText}>Solo</Text>
                                                    </View>
                                                )}
                                            </View>

                                            <View style={styles.teacherRow}>
                                                <Ionicons 
                                                    name={isCombine ? "people-outline" : "person-outline"} 
                                                    size={14} 
                                                    color={isCombine ? "#047857" : "#4b5563"} 
                                                    style={{ marginRight: 5 }} 
                                                />
                                                <Text style={[styles.teacherText, isCombine && styles.teacherTextCombine]} numberOfLines={2}>
                                                    {item.TeacherName}
                                                </Text>
                                            </View>

                                            <View style={styles.infoRow}>
                                                <Feather name="clock" color="#176734" size={14} />
                                                <Text style={styles.infoText}>{item.Time}</Text>
                                                <Ionicons name="location-outline" size={15} color="#dc2626" style={{ marginLeft: 10 }} />
                                                <Text style={styles.infoText}>{item.Room}</Text>
                                                <View style={[styles.typeBadge, isLab ? styles.typeBadgeLab : styles.typeBadgeLec]}>
                                                    <Text style={[styles.typeBadgeText, isLab && { color: '#0369a1' }]}>{isLab ? 'Lab' : 'Lec'}</Text>
                                                </View>
                                            </View>
                                        </View>
                                    );
                                })}
                            </View>
                        )
                    ))
                )}
            </View>
          </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#176734' },
  headerContainer: { width: '100%', backgroundColor: '#1c7a3e', paddingTop: 50, paddingBottom: 20, paddingHorizontal: 20, marginBottom: 20 },
  logoWrapper: { flexDirection: 'row', alignItems: 'center' },
  logo: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#fff', marginRight: 12 },
  textContainer: { flex: 1 },
  instituteName: { fontSize: 14, fontWeight: 'bold', color: '#fff' },
  attendancePortal: { fontSize: 12, color: '#fff' },

  card: { width: '92%', backgroundColor: '#fff', borderRadius: 15, overflow: 'hidden', elevation: 5 },
  menubackground: { backgroundColor: "#0e7245", padding: 15 },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  dashboardText: { fontSize: 18, fontWeight: "bold", color: "white" },
  topIconsRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconButton: { backgroundColor: "rgba(255,255,255,0.2)", padding: 8, borderRadius: 8, position: 'relative' },
  badge: { position: 'absolute', top: -5, right: -5, backgroundColor: '#dc2626', borderRadius: 10, width: 18, height: 18, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#0e7245' },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },
  logoutButton: { backgroundColor: "#dc2626", padding: 8, borderRadius: 8 },
  hamburger: { backgroundColor: '#2a8c4a', padding: 8, borderRadius: 8 },
  line: { width: 20, height: 2, backgroundColor: '#fff', marginVertical: 2 },
  dropdown: { backgroundColor: '#2a8c4a', borderRadius: 10, marginTop: 10, padding: 5 },
  menuItem: { padding: 12 },
  activeMenuItemPill: { backgroundColor: '#ffffff', borderRadius: 8, paddingVertical: 10, marginVertical: 2 },
  menuRow: { flexDirection: 'row', alignItems: 'center' },
  menuText: { color: '#fff', fontSize: 16 },
  activeMenuText: { color: '#0e7245', fontWeight: 'bold' },

  notifDropdown: { position: 'absolute', top: 55, right: 10, width: '95%', backgroundColor: '#0e7245', borderRadius: 15, zIndex: 1000, elevation: 10, overflow: 'hidden' },
  notifHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, backgroundColor: '#0e7245' },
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

  cardContent: { padding: 15 },
  DateHeader: { flexDirection: "row", alignItems: "center", marginBottom: 15 },
  DateTitle: { fontSize: 20, fontWeight: 'bold', marginLeft: 10 },

  daySection: { marginBottom: 20, borderWidth: 1, borderColor: '#176734', borderRadius: 12, overflow: 'hidden' },
  dayHeader: { backgroundColor: '#176734', padding: 10 },
  dayHeaderText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  
  timetablecard: { backgroundColor: "#f9fafb", padding: 15, borderBottomWidth: 1, borderBottomColor: '#eee' },
  timetablecardCombine: {
    backgroundColor: '#f0fdf4',
    borderLeftWidth: 3.5,
    borderLeftColor: '#059669',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  teacherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  teacherTextCombine: {
    color: '#047857',
    fontWeight: '700',
  },
  combineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#d1fae5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  combineBadgeText: {
    fontSize: 10,
    color: '#047857',
    fontWeight: 'bold',
  },
  singleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  singleBadgeText: {
    fontSize: 10,
    color: '#6b7280',
    fontWeight: '600',
  },
  typeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 'auto',
  },
  typeBadgeLab: {
    backgroundColor: '#e0f2fe',
  },
  typeBadgeLec: {
    backgroundColor: '#f3f4f6',
  },
  typeBadgeText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#4b5563',
  },
  subjectText: { fontSize: 16, fontWeight: 'bold', color: '#111' },
  teacherText: { fontSize: 13, color: '#4b5563', flex: 1 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  infoText: { fontSize: 13, color: '#333' }
});

export default StudentScreen2;