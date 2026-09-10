import React, { useState, useEffect, useCallback } from "react";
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
    Modal,
    Pressable,
} from "react-native";
import Icon from 'react-native-vector-icons/MaterialIcons';
import Feather from 'react-native-vector-icons/Feather';
import Ionicons from 'react-native-vector-icons/Ionicons';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

const TimetableCard = ({ item, onCancel }) => (
    <View style={styles.card}>
        <View style={styles.timeRow}>
            <Feather name="clock" color="#176734" size={16} />
            <Text style={styles.timeText}>{item.Time}</Text>
        </View>
        <Text style={styles.subjectText}>{item.Subject}</Text>
        <View style={styles.infoRow}>
            <Text style={styles.sectionText}>{item.Section}</Text>
            <Text style={styles.dot}>•</Text>
            <Ionicons name="location-outline" color="#666" size={16} />
            <Text style={styles.locationText}>{item.Room}</Text>
        </View>
        
        <TouchableOpacity 
            style={styles.cancelBtn} 
            activeOpacity={0.8}
            onPress={() => onCancel(item)}
        >
            <MaterialCommunityIcons name="close" color="#fff" size={18} />
            <Text style={styles.cancelBtnText}>Cancel</Text>
        </TouchableOpacity>
    </View>
);

const TeacherScreen4_WeekTimetable = ({ route, navigation }) => {
    const { user } = route.params || { id: 1 };
    const [fullTimetable, setFullTimetable] = useState([]);
    const [loading, setLoading] = useState(true);
    const [notifCount, setNotifCount] = useState(0);
    const [dropdownVisible, setDropdownVisible] = useState(false);

    useFocusEffect(
        useCallback(() => {
            fetchData();
        }, [user.id])
    );

    const fetchData = async () => {
        try {
            setLoading(true);
            const { fetchApi } = require('../services/api');
            
            const data = await fetchApi(`/api/teacher/${user.id}/timetable`);
            const daysOrder = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
            const grouped = {};
            data.forEach(item => {
                const day = item.Day?.trim();
                if (!grouped[day]) grouped[day] = [];
                grouped[day].push(item);
            });
            const orderedGrouped = daysOrder
                .filter(day => grouped[day])
                .map(day => ({ day, classes: grouped[day] }));
            setFullTimetable(orderedGrouped);

            // Fetch notification count
            const countRes = await fetchApi(`/api/teacher/${user.id}/pending-count`);
            setNotifCount(countRes.count);
        } catch (error) {
            console.error("Failed to fetch teacher week timetable:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleCancelClass = (item) => {
        Alert.alert(
            "Cancel Class",
            `Are you sure you want to cancel the ${item.Subject} class?`,
            [
                { text: "No", style: "cancel" },
                {
                    text: "Yes, Cancel",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            const { fetchApi } = require('../services/api');
                            await fetchApi('/api/class/cancel', {
                                method: 'POST',
                                body: JSON.stringify({
                                    SecId: item.SecId,
                                    Subject: item.Subject,
                                    TeacherId: user.id || user.Tid,
                                    Date: new Date()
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

    const handleMenuNavigate = (view) => {
        setDropdownVisible(false);
        if (view === 'Today') navigation.navigate("TeacherMainScreen", { user });
        if (view === 'Missed') navigation.navigate("TeacherScreen5_missedClasses", { user });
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
                    <Text style={styles.sectionTitle}>Weekly Timetable</Text>
                    <View style={styles.headerBtns}>
                        <TouchableOpacity style={styles.dropdownBtn} onPress={() => setDropdownVisible(true)}>
                            <Feather name="calendar" size={18} color="#fff" />
                            <Text style={styles.dropdownText}>Week</Text>
                            <Icon name="keyboard-arrow-down" size={18} color="#fff" />
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate("NotificationScreen", { user })}>
                            <MaterialCommunityIcons name="bell-outline" size={22} color="#fff" />
                            {!!notifCount && <View style={styles.badge}><Text style={styles.badgeText}>{notifCount}</Text></View>}
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.iconBtn, { backgroundColor: '#dc2626' }]} onPress={() => navigation.replace("Login")}>
                            <MaterialCommunityIcons name="logout" size={20} color="#fff" />
                        </TouchableOpacity>
                    </View>
                </View>

                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
                    {loading ? (
                        <ActivityIndicator size="large" color="#176734" style={{ marginTop: 40 }} />
                    ) : fullTimetable.length === 0 ? (
                        <View style={styles.emptyContainer}>
                            <Feather name="calendar" size={48} color="#d1d5db" />
                            <Text style={styles.emptyText}>No classes scheduled.</Text>
                        </View>
                    ) : (
                        fullTimetable.map((group, idx) => (
                            <View key={idx} style={styles.dayGroup}>
                                <Text style={styles.dayTitle}>{group.day}</Text>
                                {group.classes.map((cls, i) => (
                                    <TimetableCard 
                                        key={cls.Id || i} 
                                        item={cls} 
                                        onCancel={handleCancelClass}
                                    />
                                ))}
                            </View>
                        ))
                    )}
                </ScrollView>
            </View>

            <Modal visible={dropdownVisible} transparent animationType="fade">
                <Pressable style={styles.modalOverlay} onPress={() => setDropdownVisible(false)}>
                    <View style={styles.dropdownMenu}>
                        <TouchableOpacity style={styles.dropdownItem} onPress={() => handleMenuNavigate('Today')}>
                            <Text style={styles.dropdownItemText}>Day View</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.dropdownItem} onPress={() => handleMenuNavigate('Week')}>
                            <Text style={styles.dropdownItemText}>Week View</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.dropdownItem} onPress={() => handleMenuNavigate('Missed')}>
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
    header: { padding: 16, paddingTop: 50, flexDirection: 'row', alignItems: 'center' },
    logoWrapper: { flexDirection: 'row', alignItems: 'center', flex: 1 },
    logo: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#fff', marginRight: 10 },
    headerTextContainer: { flex: 1 },
    instituteName: { fontSize: 14, fontWeight: 'bold', color: '#fff' },
    portalName: { fontSize: 12, color: '#d4f0dc' },

    contentCard: { flex: 1, backgroundColor: '#fff', borderTopLeftRadius: 25, borderTopRightRadius: 25, paddingHorizontal: 16, paddingTop: 20 },
    
    titleRow: { marginBottom: 20 },
    sectionTitle: { fontSize: 22, fontWeight: 'bold', color: '#176734', marginBottom: 15 },
    
    headerBtns: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    dropdownBtn: { backgroundColor: '#176734', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, paddingVertical: 8, borderRadius: 20, gap: 5 },
    dropdownText: { color: '#fff', fontWeight: 'bold' },
    iconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#176734', justifyContent: 'center', alignItems: 'center' },
    badge: { position: 'absolute', top: -5, right: -5, backgroundColor: '#dc2626', borderRadius: 10, width: 18, height: 18, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#fff' },
    badgeText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },

    dayGroup: { backgroundColor: '#f0fdf4', borderRadius: 15, padding: 12, marginBottom: 20, borderWidth: 1, borderColor: '#176734' },
    dayTitle: { fontSize: 18, fontWeight: 'bold', color: '#176734', marginBottom: 12 },

    card: { backgroundColor: '#fff', borderRadius: 12, padding: 15, marginBottom: 12, borderWidth: 1, borderColor: '#e5e7eb', elevation: 2 },
    timeRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
    timeText: { marginLeft: 8, fontSize: 14, color: '#176734', fontWeight: 'bold' },
    subjectText: { fontSize: 18, fontWeight: 'bold', color: '#111', marginBottom: 5 },
    infoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
    sectionText: { fontSize: 13, color: '#666' },
    dot: { marginHorizontal: 8, color: '#ccc' },
    locationText: { marginLeft: 5, fontSize: 13, color: '#666' },
    
    cancelBtn: { backgroundColor: '#dc2626', borderRadius: 20, paddingVertical: 10, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
    cancelBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },

    emptyContainer: { alignItems: 'center', marginTop: 50 },
    emptyText: { color: '#9ca3af', marginTop: 10 },

    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'center', alignItems: 'center' },
    dropdownMenu: { backgroundColor: '#fff', borderRadius: 15, width: '80%', padding: 10 },
    dropdownItem: { padding: 15, borderBottomWidth: 0.5, borderBottomColor: '#eee' },
    dropdownItemText: { fontSize: 16, color: '#176734', fontWeight: 'bold', textAlign: 'center' }
});

export default TeacherScreen4_WeekTimetable;
