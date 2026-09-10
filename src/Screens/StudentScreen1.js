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
  Dimensions,
  Alert,
} from "react-native";
import { fetchApi } from '../services/api';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Feather from 'react-native-vector-icons/Feather';

const { width } = Dimensions.get('window');
const moderateScale = (size, factor = 0.5) => size + ((width / 375 * size) - size) * factor;

const StudentScreen1 = ({ route, navigation }) => {
  const user = route.params?.user || { id: 1, name: "Student" };
  const [timetable, setTimetable] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);

  useFocusEffect(
    useCallback(() => {
      loadTimetable();
      loadNotifications();
      if (route.params?.openNotif) {
        setNotifOpen(true);
      }
    }, [user.id, route.params?.openNotif])
  );

  const loadNotifications = async () => {
    try {
      const data = await fetchApi(`/api/student/${user.id}/notifications`);
      setNotifications(data);
    } catch (error) {
      console.error("Notif Error:", error);
    }
  };

  const loadTimetable = async () => {
    try {
      setLoading(true);
      console.log("DEBUG: Fetching timetable for Student ID:", user.id);

      const data = await fetchApi(`/api/student/${user.id}/timetable`);
      console.log("DEBUG: API Response Received:", JSON.stringify(data, null, 2));

      const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const currentDay = dayNames[new Date().getDay()].trim().toLowerCase();
      console.log("DEBUG: Today is:", currentDay);

      const todaysClasses = data.filter(item => {
        const itemDay = item.Day ? item.Day.trim().toLowerCase() : "";
        console.log(`DEBUG: Comparing DB Day '${itemDay}' with Current Day '${currentDay}'`);
        return itemDay === currentDay;
      });

      setTimetable(todaysClasses);
    } catch (error) {
      console.error("DEBUG API Error:", error);
      Alert.alert("Connection Error", "Check your API or Database connection.");
    } finally {
      setLoading(false);
    }
  };

  const formattedDate = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });

  const menuItems = [
    { title: "Today's Timetable", icon: "calendar-month-outline", type: "MaterialCommunityIcons", screen: 'StudentScreen1' },
    { title: "Week Timetable", icon: "calendar-outline", type: "Ionicons", screen: 'StudentScreen2' },
    { title: "Attendance", icon: "checklist", type: "MaterialIcons", screen: 'StudentScreen3_Attendance' },
  ];

  const handleMenuNavigate = (screen) => {
    setOpen(false);
    if (screen === 'StudentScreen1') return;
    navigation.navigate(screen, { user });
  };

  const renderIcon = (item) => {
    const size = moderateScale(22);
    const color = "#fff";
    switch (item.type) {
      case "MaterialCommunityIcons":
        return <MaterialIcons name="calendar-today" size={size} color={color} style={{ marginRight: 15 }} />;
      case "MaterialIcons":
        return <MaterialIcons name={item.icon} size={size} color={color} style={{ marginRight: 15 }} />;
      case "Ionicons":
        return <Ionicons name={item.icon} size={size} color={color} style={{ marginRight: 15 }} />;
      default:
        return <MaterialIcons name="list" size={size} color={color} style={{ marginRight: 15 }} />;
    }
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
              <Ionicons name="menu" size={moderateScale(24)} color="#fff" />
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
                style={styles.menuItem}
                onPress={() => handleMenuNavigate(item.screen)}
              >
                <View style={styles.menuRow}>
                  {renderIcon(item)}
                  <Text style={styles.menuText}>{item.title}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      <ScrollView style={styles.mainArea} contentContainerStyle={styles.scrollContent}>
        {/* ── DATE SECTION ── */}
        <View style={styles.dateSection}>
          <Feather name="calendar" size={moderateScale(26)} color="#1a7a3c" />
          <Text style={styles.dateText}>{formattedDate}</Text>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color="#1a7a3c" style={{ marginTop: 50 }} />
        ) : timetable.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Feather name="info" size={40} color="#ccc" />
            <Text style={styles.emptyText}>No classes scheduled for today.</Text>

            <TouchableOpacity
              style={styles.viewWeeklyBtn}
              onPress={() => navigation.navigate("StudentScreen2", { user })}
            >
              <Text style={styles.viewWeeklyBtnText}>View Weekly Timetable</Text>
            </TouchableOpacity>

            <View style={styles.debugBox}>
              <Text style={styles.debugText}>Current Day: {new Date().toLocaleDateString('en-US', { weekday: 'long' })}</Text>
              <Text style={styles.debugText}>User ID: {user.id}</Text>
            </View>
          </View>
        ) : (
          timetable.map((item, index) => (
            <View key={index} style={styles.card}>
              <Text style={styles.cardTitle}>{item.Subject}</Text>
              <Text style={styles.cardTeacher}>{item.TeacherName}</Text>

              <View style={styles.cardInfoRow}>
                <View style={styles.cardInfoItem}>
                  <Ionicons name="time-outline" size={moderateScale(18)} color="#1a7a3c" />
                  <Text style={styles.cardInfoText}>{item.Time}</Text>
                </View>
                <View style={styles.cardInfoItem}>
                  <Ionicons name="location-outline" size={moderateScale(18)} color="#dc2626" />
                  <Text style={styles.cardInfoText}>{item.Room}</Text>
                </View>
              </View>

              <View style={styles.classBadge}>
                <Text style={styles.classBadgeText}>
                  {item.Room?.toLowerCase().includes('lab') ? 'Lab' : 'Lecture'}
                </Text>
              </View>
            </View>
          ))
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

  mainArea: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    flex: 1,
  },
  scrollContent: { padding: 20, paddingBottom: 40 },
  dateSection: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 25 },
  dateText: { fontSize: 22, fontWeight: 'bold', color: '#111' },

  card: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1.5,
    borderColor: '#1a7a3c',
    borderRadius: 15,
    padding: 18,
    marginBottom: 18,
  },
  cardTitle: { fontSize: 20, fontWeight: 'bold', color: '#111' },
  cardTeacher: { fontSize: 15, color: '#666', marginTop: 4, marginBottom: 12 },
  cardInfoRow: { flexDirection: 'row', gap: 25, marginBottom: 18 },
  cardInfoItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardInfoText: { fontSize: 14, color: '#444', fontWeight: '500' },

  classBadge: {
    backgroundColor: '#1a7a3c',
    alignSelf: 'flex-start',
    paddingHorizontal: 20,
    paddingVertical: 6,
    borderRadius: 8
  },
  classBadgeText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },

  emptyContainer: { alignItems: 'center', marginTop: 80, paddingHorizontal: 20 },
  emptyText: { color: '#666', fontSize: 16, marginTop: 10, fontWeight: '500', textAlign: 'center' },

  viewWeeklyBtn: {
    backgroundColor: '#1a7a3c',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 20
  },
  viewWeeklyBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },

  debugBox: { marginTop: 30, alignItems: 'center', opacity: 0.5 },
  debugText: { color: '#999', fontSize: 12, marginTop: 5 },

  dashboardBarContainer: { backgroundColor: '#0e7245' },
  dropdown: {
    backgroundColor: '#2a8c4a',
    marginHorizontal: 20,
    marginBottom: 15,
    borderRadius: 12,
    padding: 5,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  menuItem: { padding: 12, borderBottomWidth: 0.5, borderBottomColor: 'rgba(255,255,255,0.1)' },
  menuRow: { flexDirection: 'row', alignItems: 'center' },
  menuText: { color: '#fff', fontSize: 16, fontWeight: '500' }
});

export default StudentScreen1;