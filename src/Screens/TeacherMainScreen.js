import React, { useState, useEffect, useCallback } from "react";
import { useFocusEffect } from "@react-navigation/native";
import {
    SafeAreaView,
    Text,
    View,
    TouchableOpacity,
    Pressable,
    StyleSheet,
    Image,
    StatusBar,
    ScrollView,
    Modal,
    ActivityIndicator,
} from "react-native";
import Icon from 'react-native-vector-icons/MaterialIcons';
import Feather from 'react-native-vector-icons/Feather';
import Ionicons from 'react-native-vector-icons/Ionicons';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

const ClassCard = ({ item, onMarkAttendance, onViewAttendance, onCancelClass }) => (
    <View style={styles.card}>
        <View style={styles.timeRow}>
            <Feather name="clock" color="#176734" size={16} />
            <Text style={styles.timeText}>{item.Time}</Text>
        </View>
        <Text style={styles.subjectText}>{item.Subject}</Text>
        <Text style={styles.sectionText}>{item.Section}</Text>
        <View style={styles.locationRow}>
            <Ionicons name="location-outline" color="#176734" size={16} />
            <Text style={styles.locationText}>{item.Room}</Text>
        </View>

        {/* Action Buttons as requested */}
        <TouchableOpacity
            style={[styles.markBtn, !item.Active && styles.markBtnInactive]}
            activeOpacity={0.8}
            onPress={() => onMarkAttendance(item)}
        >
            <Text style={styles.markBtnText}>Mark Attendance</Text>
        </TouchableOpacity>

        <View style={styles.actionRow}>
            <TouchableOpacity style={styles.viewBtn} activeOpacity={0.7} onPress={() => onViewAttendance(item)}>
                <Feather name="eye" color="#176734" size={16} />
                <Text style={styles.viewBtnText}>View</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelBtn} activeOpacity={0.8} onPress={() => onCancelClass(item)}>
                <Icon name="close" color="#fff" size={16} />
                <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
        </View>
    </View>
);

const TeacherMainScreen = ({ route, navigation }) => {
    const user = route.params?.user || { id: 1 };
    const [dropdownVisible, setDropdownVisible] = useState(false);
    const [selectedView, setSelectedView] = useState('Today');
    const [timetableData, setTimetableData] = useState([]);
    const [fullTimetable, setFullTimetable] = useState([]);
    const [loading, setLoading] = useState(true);
    const [notifCount, setNotifCount] = useState(0);

    useFocusEffect(
        useCallback(() => {
            const fetchData = async () => {
                try {
                    setLoading(true);
                    const { fetchApi } = require('../services/api');

                    // Fetch all classes for the teacher
                    const data = await fetchApi(`/api/teacher/${user.id}/timetable`);
                    setFullTimetable(data);
                    filterClasses(data, 'Today');

                    // Fetch notification count
                    const countRes = await fetchApi(`/api/teacher/${user.id}/pending-count`);
                    setNotifCount(countRes.count);
                } catch (error) {
                    console.error("Failed to fetch data:", error);
                } finally {
                    setLoading(false);
                }
            };
            fetchData();
        }, [user.id, selectedView])
    );

    const filterClasses = (data, view) => {
        if (view === 'Today') {
            const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
            const currentDay = dayNames[new Date().getDay()].trim().toLowerCase();
            setTimetableData(data.filter(item =>
                item.Day && item.Day.trim().toLowerCase() === currentDay
            ));
        } else if (view === 'Week') {
            setTimetableData(data);
        } else {
            setTimetableData(data); // Fallback
        }
    };

    const handleViewChange = (view) => {
        if (view === 'Week') {
            navigation.navigate("TeacherScreen4_WeekTimetable", { user });
        } else if (view === 'Missed') {
            navigation.navigate("TeacherScreen5_missedClasses", { user });
        } else {
            setSelectedView(view);
            filterClasses(fullTimetable, view);
        }
        setDropdownVisible(false);
    };

    const handleCancelClass = async (item) => {
        const { Alert } = require('react-native');
        Alert.alert(
            "Cancel Class",
            `Are you sure you want to cancel the ${item.Subject} class? A notification will be sent to students.`,
            [
                { text: "No", style: "cancel" },
                {
                    text: "Yes, Cancel",
                    onPress: async () => {
                        try {
                            const { fetchApi } = require('../services/api');
                            await fetchApi('/api/class/cancel', {
                                method: 'POST',
                                body: JSON.stringify({
                                    SecId: item.SecId,
                                    Subject: item.Subject,
                                    TeacherId: user.id || user.Tid,
                                    Date: new Date().toISOString()
                                })
                            });
                            Alert.alert("Success", "Class cancelled and students notified.");
                        } catch (error) {
                            Alert.alert("Error", "Failed to cancel class.");
                        }
                    }
                }
            ]
        );
    };

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#176734" />

            <View style={styles.header}>
                <View style={styles.logoWrapper}>
                    <Image
                        source={require('../assets/images/logo_biit.jpg')}
                        style={styles.logo}
                        resizeMode="contain"
                    />
                    <View style={styles.headerTextContainer}>
                        <Text style={styles.instituteName}>Barani Institute Of Information Technology</Text>
                        <Text style={styles.portalName}>Attendance Portal</Text>
                    </View>
                </View>
            </View>

            <View style={styles.contentCard}>
                <View style={styles.titleRow}>
                    <Text style={styles.sectionTitle}>{selectedView === 'Today' ? "Today's Timetable" : "Weekly Timetable"}</Text>
                </View>

                <View style={styles.pillRow}>
                    <TouchableOpacity style={styles.dayPill} onPress={() => setDropdownVisible(true)}>
                        <MaterialCommunityIcons name="calendar-month-outline" color="#fff" size={15} />
                        <Text style={styles.dayText}> {selectedView}</Text>
                        <MaterialCommunityIcons name="chevron-down" color="#fff" size={15} />
                    </TouchableOpacity>

                    <View style={styles.headerActionBtns}>
                        <TouchableOpacity
                            style={[styles.logoutBtn, { backgroundColor: '#0e7245' }]}
                            onPress={() => navigation.navigate("NotificationScreen", { user })}
                        >
                            <MaterialCommunityIcons name="bell-outline" size={20} color="#fff" />
                            {!!notifCount && (
                                <View style={styles.badge}><Text style={styles.badgeText}>{notifCount}</Text></View>
                            )}
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.logoutBtn} onPress={() => navigation.replace("Login")}>
                            <MaterialCommunityIcons name="logout" size={20} color="#fff" />
                        </TouchableOpacity>
                    </View>
                </View>

                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
                    {loading ? (
                        <ActivityIndicator size="large" color="#176734" style={{ marginTop: 40 }} />
                    ) : timetableData.length === 0 ? (
                        <View style={styles.emptyContainer}>
                            <Feather name="calendar" size={48} color="#d1d5db" />
                            <Text style={styles.emptyText}>No classes {selectedView.toLowerCase()}.</Text>
                        </View>
                    ) : (
                        timetableData.map((item, i) => (
                            <ClassCard
                                key={item.Id || i}
                                item={item}
                                onMarkAttendance={(item) => navigation.navigate("TeacherScreen2_Attendance", {
                                    secId: item.SecId,
                                    subject: item.Subject,
                                    section: item.Section,
                                    user
                                })}
                                onViewAttendance={(item) => navigation.navigate("TeacherScreen3_ViewAttendance", {
                                    secId: item.SecId,
                                    subject: item.Subject,
                                    section: item.Section,
                                    user
                                })}
                                onCancelClass={handleCancelClass}
                            />
                        ))
                    )}
                </ScrollView>
            </View>

            {/* View Selection Modal */}
            <Modal visible={dropdownVisible} transparent animationType="fade">
                <Pressable style={styles.modalOverlay} onPress={() => setDropdownVisible(false)}>
                    <View style={styles.dropdownMenu}>
                        <TouchableOpacity style={styles.dropdownItem} onPress={() => handleViewChange('Today')}>
                            <Text style={styles.dropdownItemText}>Day View</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.dropdownItem} onPress={() => handleViewChange('Week')}>
                            <Text style={styles.dropdownItemText}>Week View</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.dropdownItem} onPress={() => handleViewChange('Missed')}>
                            <Text style={styles.dropdownItemText}>Missed Classes</Text>
                        </TouchableOpacity>
                    </View>
                </Pressable>
            </Modal>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#176734' },
    header: { padding: 16, paddingTop: 40, flexDirection: 'row', alignItems: 'center', },
    logoWrapper: { flexDirection: 'row', alignItems: 'center', flex: 1 },
    logo: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#fff', marginRight: 10 },
    headerTextContainer: { flex: 1 },
    instituteName: { fontSize: 14, fontWeight: 'bold', color: '#fff' },
    portalName: { fontSize: 12, color: '#d4f0dc' },

    contentCard: { flex: 1, backgroundColor: '#fff', borderTopLeftRadius: 25, borderTopRightRadius: 25, paddingHorizontal: 20, paddingTop: 20 },
    titleRow: { marginBottom: 15 },
    sectionTitle: { fontSize: 22, fontWeight: 'bold', color: '#176734' },
    pillRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
    headerActionBtns: { flexDirection: 'row', gap: 10, alignItems: 'center' },
    dayPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#176734', borderRadius: 20, paddingHorizontal: 15, paddingVertical: 8 },
    dayText: { color: '#fff', fontWeight: 'bold' },
    logoutBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#c0392b', justifyContent: 'center', alignItems: 'center' },
    badge: { position: 'absolute', top: -5, right: -5, backgroundColor: '#dc2626', borderRadius: 10, width: 18, height: 18, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#fff' },
    badgeText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },

    card: { backgroundColor: '#e8f5e9', borderRadius: 15, padding: 15, marginBottom: 15, borderWidth: 1, borderColor: '#176734' },
    timeRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
    timeText: { marginLeft: 8, fontWeight: 'bold', color: '#176734' },
    subjectText: { fontSize: 18, fontWeight: 'bold', color: '#1a1a1a', marginBottom: 2 },
    sectionText: { fontSize: 13, color: '#666', marginBottom: 8 },
    locationRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
    locationText: { marginLeft: 5, color: '#333' },

    markBtn: { backgroundColor: '#176734', borderRadius: 25, paddingVertical: 12, alignItems: 'center', marginBottom: 10 },
    markBtnInactive: { backgroundColor: '#9ca3af' },
    markBtnText: { color: '#fff', fontWeight: 'bold' },

    actionRow: { flexDirection: 'row', gap: 10 },
    viewBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', borderRadius: 25, paddingVertical: 10, borderWidth: 1, borderColor: '#176734' },
    viewBtnText: { marginLeft: 5, color: '#176734', fontWeight: 'bold' },
    cancelBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#e53935', borderRadius: 25, paddingVertical: 10 },
    cancelBtnText: { marginLeft: 5, color: '#fff', fontWeight: 'bold' },

    emptyContainer: { alignItems: 'center', marginTop: 50 },
    emptyText: { color: '#9ca3af', marginTop: 10 },

    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'center', alignItems: 'center' },
    dropdownMenu: { backgroundColor: '#fff', borderRadius: 15, width: '80%', padding: 10 },
    dropdownItem: { padding: 15, borderBottomWidth: 0.5, borderBottomColor: '#eee' },
    dropdownItemText: { fontSize: 16, color: '#176734', fontWeight: 'bold', textAlign: 'center' }
});

export default TeacherMainScreen;