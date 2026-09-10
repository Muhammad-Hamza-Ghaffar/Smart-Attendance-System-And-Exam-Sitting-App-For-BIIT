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
    RefreshControl,
} from "react-native";
import Icon from 'react-native-vector-icons/MaterialIcons';
import Feather from 'react-native-vector-icons/Feather';
import Ionicons from 'react-native-vector-icons/Ionicons';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

const MissedClassCard = ({ item, onMarkAttendance }) => (
    <View style={styles.card}>
        <View style={styles.timeRow}>
            <Feather name="clock" color="#dc2626" size={16} />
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
            style={styles.markBtn} 
            activeOpacity={0.8} 
            onPress={() => onMarkAttendance(item)}
        >
            <MaterialCommunityIcons name="check-circle-outline" color="#fff" size={18} />
            <Text style={styles.markBtnText}>Mark Attendance</Text>
        </TouchableOpacity>
    </View>
);

const TeacherScreen5_missedClasses = ({ route, navigation }) => {
    const { user } = route.params || { id: 1 };
    const [missedGroups, setMissedGroups] = useState([]);
    const [loading, setLoading] = useState(true);
    const [notifCount, setNotifCount] = useState(0);
    const [dropdownVisible, setDropdownVisible] = useState(false);
    const [refreshing, setRefreshing] = useState(false);

    useFocusEffect(
        useCallback(() => {
            fetchData();
        }, [user.id])
    );

    const fetchData = async (isRefresh = false) => {
        try {
            if (isRefresh) setRefreshing(true);
            else setLoading(true);
            
            const { fetchApi } = require('../services/api');
            
            // 1. Fetch missed/cancelled classes
            const teacherId = user.id || user.Tid || 1;
            const data = await fetchApi(`/api/teacher/${teacherId}/missed`);
            
            // Group by Date
            const grouped = {};
            data.forEach(item => {
                // Parse date manually to avoid timezone shifts
                const dPart = item.Date.split('T')[0];
                const [y, m, d] = dPart.split('-').map(Number);
                const localDate = new Date(y, m - 1, d);
                
                const dateStr = localDate.toLocaleDateString('en-US', { 
                    month: 'long', day: 'numeric', year: 'numeric' 
                });
                if (!grouped[dateStr]) grouped[dateStr] = [];
                grouped[dateStr].push(item);
            });
            
            const orderedGroups = Object.keys(grouped).map(date => ({
                date,
                classes: grouped[date]
            })).sort((a, b) => new Date(b.date) - new Date(a.date));
            setMissedGroups(orderedGroups);
 
            // 2. Fetch notification count
            const countRes = await fetchApi(`/api/teacher/${teacherId}/pending-count`);
            setNotifCount(countRes.count);
        } catch (error) {
            console.error("Failed to fetch missed classes:", error);
            setMissedGroups([]);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };
 
    const onRefresh = () => fetchData(true);

    const handleMenuNavigate = (view) => {
        setDropdownVisible(false);
        if (view === 'Today') navigation.navigate("TeacherMainScreen", { user });
        if (view === 'Week') navigation.navigate("TeacherScreen4_WeekTimetable", { user });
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
                    <Text style={styles.sectionTitle}>Missed/Cancelled</Text>
                    <View style={styles.headerBtns}>
                        <TouchableOpacity style={[styles.dropdownBtn, { backgroundColor: '#dc2626' }]} onPress={() => setDropdownVisible(true)}>
                            <MaterialCommunityIcons name="clipboard-text-outline" size={18} color="#fff" />
                            <Text style={styles.dropdownText}>Missed</Text>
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

                <ScrollView 
                    showsVerticalScrollIndicator={false} 
                    contentContainerStyle={{ paddingBottom: 40 }}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#176734']} />
                    }
                >
                    {loading ? (
                        <ActivityIndicator size="large" color="#176734" style={{ marginTop: 40 }} />
                    ) : missedGroups.length === 0 ? (
                        <View style={styles.emptyContainer}>
                            <MaterialCommunityIcons name="check-decagram" size={60} color="#176734" />
                            <Text style={styles.emptyText}>Great! No missed classes.</Text>
                        </View>
                    ) : (
                        missedGroups.map((group, idx) => (
                            <View key={idx} style={styles.dateGroup}>
                                <View style={styles.dateHeaderRow}>
                                    <Feather name="alert-triangle" size={20} color="#dc2626" />
                                    <Text style={styles.dateTitle}>{group.date}</Text>
                                    <View style={styles.countBadge}>
                                        <Text style={styles.countBadgeText}>{group.classes.length} Items</Text>
                                    </View>
                                </View>
                                {group.classes.map((cls, i) => (
                                    <MissedClassCard 
                                        key={cls.Id || i} 
                                        item={cls} 
                                        onMarkAttendance={(item) => navigation.navigate("TeacherScreen2_Attendance", { 
                                            secId: item.SecId, 
                                            subject: item.Subject, 
                                            section: item.Section,
                                            date: item.Date, // Pass the date of the missed class
                                            user 
                                        })}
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
    sectionTitle: { fontSize: 20, fontWeight: 'bold', color: '#176734', marginBottom: 15 },
    
    headerBtns: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    dropdownBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, gap: 5 },
    dropdownText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
    
    iconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#176734', justifyContent: 'center', alignItems: 'center' },
    badge: { position: 'absolute', top: -5, right: -5, backgroundColor: '#dc2626', borderRadius: 10, width: 18, height: 18, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#fff' },
    badgeText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },

    dateGroup: { backgroundColor: '#fee2e2', borderRadius: 15, padding: 12, marginBottom: 20, borderWidth: 1, borderColor: '#dc2626' },
    dateHeaderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 15, gap: 8 },
    dateTitle: { fontSize: 18, fontWeight: 'bold', color: '#991b1b', flex: 1 },
    countBadge: { backgroundColor: '#dc2626', paddingHorizontal: 10, paddingVertical: 2, borderRadius: 10 },
    countBadgeText: { color: '#fff', fontSize: 11, fontWeight: 'bold' },

    card: { backgroundColor: '#fff', borderRadius: 12, padding: 15, marginBottom: 12, borderWidth: 1, borderColor: '#e5e7eb', elevation: 2 },
    timeRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
    timeText: { marginLeft: 8, fontSize: 14, color: '#dc2626', fontWeight: 'bold' },
    subjectText: { fontSize: 18, fontWeight: 'bold', color: '#111', marginBottom: 5 },
    infoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
    sectionText: { fontSize: 13, color: '#666' },
    dot: { marginHorizontal: 8, color: '#ccc' },
    locationText: { marginLeft: 5, fontSize: 13, color: '#666' },
    
    markBtn: { backgroundColor: '#176734', borderRadius: 20, paddingVertical: 10, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
    markBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },

    emptyContainer: { alignItems: 'center', marginTop: 60 },
    emptyText: { color: '#176734', marginTop: 15, fontSize: 16, fontWeight: '600' },

    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'center', alignItems: 'center' },
    dropdownMenu: { backgroundColor: '#fff', borderRadius: 15, width: '80%', padding: 10 },
    dropdownItem: { padding: 15, borderBottomWidth: 0.5, borderBottomColor: '#eee' },
    dropdownItemText: { fontSize: 16, color: '#176734', fontWeight: 'bold', textAlign: 'center' }
});

export default TeacherScreen5_missedClasses;
