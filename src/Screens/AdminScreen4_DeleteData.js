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
    TextInput,
    ActivityIndicator,
    Alert,
    Pressable,
    Modal,
} from "react-native";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import MaterialIcons from "react-native-vector-icons/MaterialIcons";
import { fetchApi } from '../services/api';

const GREEN_DARK = "#176734";
const GREEN_MID = "#0e7245";
const GREEN_CARD = "#1c7a3e";
const WHITE = "#ffffff";
const GRAY_TEXT = "#6b7280";
const BLACK_TEXT = "#111827";
const RED_ACCENT = "#dc2626";

const MENU_ITEMS = [
    { title: "Import Data", icon: "upload", screen: "AdminScreen1" },
    { title: "View Timetable", icon: "calendar-blank-outline", screen: "AdminScreen2_ViewTimetable" },
    { title: "View Attendance", icon: "chart-bar", screen: "AdminScreen3_ViewAttendance" },
    { title: "Delete Data", icon: "delete-outline", screen: "AdminScreen4_DeleteData", color: "#fffdfdff" },
    { title: "Logout", icon: "logout", screen: "Login", color: "#fffdfdff" },
];

const MCIcon = ({ name, size, color, style }) => (
    <MaterialCommunityIcons name={name} size={size} color={color} style={style} />
);

const AdminScreen4_DeleteData = ({ navigation }) => {
    const [menuOpen, setMenuOpen] = useState(false);
    const [notifOpen, setNotifOpen] = useState(false);
    const [notifications, setNotifications] = useState([]);

    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);

    const loadNotifications = async () => {
        try {
            const data = await fetchApi('/api/admin/notifications');
            setNotifications(data || []);
        } catch (err) {
            console.log("Admin Notif error:", err);
        }
    };

    const handleMenuClick = (item) => {
        setMenuOpen(false);
        if (item.title === "Logout") {
            Alert.alert("Logout", "Are you sure you want to logout?", [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Logout",
                    onPress: () => navigation.reset({ index: 0, routes: [{ name: "Login" }] })
                }
            ]);
        } else if (item.screen && item.screen !== "AdminScreen4_DeleteData") {
            navigation.navigate(item.screen);
        }
    };

    const handleDeleteData = () => {
        if (!username.trim() || !password.trim()) {
            Alert.alert("Validation Error", "Please enter your admin username/email and password to verify authorization.");
            return;
        }

        Alert.alert(
            "⚠️ Confirm Data Deletion",
            "Are you sure you want to delete all database data? This will clear all attendance records, timetables, enrollments, students, teachers, and notifications while keeping table structures intact.",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Yes, Delete Everything",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            setLoading(true);
                            const res = await fetchApi('/api/admin/delete-data', {
                                method: 'POST',
                                body: JSON.stringify({
                                    Username: username.trim(),
                                    Password: password.trim()
                                })
                            });
                            Alert.alert("✅ Database Cleared", res.message || "All dynamic data cleared from database successfully. Structure preserved.");
                            setUsername("");
                            setPassword("");
                        } catch (error) {
                            Alert.alert("❌ Authentication Failed", error.message || "Failed to clear database data. Check credentials.");
                        } finally {
                            setLoading(false);
                        }
                    }
                }
            ]
        );
    };

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor={GREEN_DARK} />
            <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.overlay}>

                    {/* ── HEADER ── */}
                    <View style={styles.headerContainer}>
                        <View style={styles.logoWrapper}>
                            <Image
                                source={require("../assets/images/logo_biit.png")}
                                style={styles.logo}
                            />
                            <View style={styles.textContainer}>
                                <Text style={styles.instituteName}>
                                    Barani Institute Of Information Technology
                                </Text>
                                <Text style={styles.attendancePortal}>Attendance Portal</Text>
                            </View>

                            {/* Notification Bell Icon */}
                            <TouchableOpacity
                                style={styles.bellBtn}
                                onPress={() => {
                                    setNotifOpen(!notifOpen);
                                    if (!notifOpen) loadNotifications();
                                }}
                            >
                                <MaterialIcons name="notifications-none" size={24} color={WHITE} />
                                {notifications.length > 0 && (
                                    <View style={styles.badge}>
                                        <Text style={styles.badgeText}>{notifications.length}</Text>
                                    </View>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* Notification Dropdown */}
                    {notifOpen && (
                        <View style={styles.notifCard}>
                            <View style={styles.notifHeader}>
                                <Text style={styles.notifTitle}>Admin Notifications</Text>
                                <TouchableOpacity onPress={() => setNotifOpen(false)}>
                                    <MCIcon name="close" size={20} color={WHITE} />
                                </TouchableOpacity>
                            </View>
                            <ScrollView style={{ maxHeight: 200, padding: 10 }}>
                                {notifications.length === 0 ? (
                                    <Text style={{ color: WHITE, textAlign: 'center', opacity: 0.8 }}>No admin notifications.</Text>
                                ) : (
                                    notifications.map((item, idx) => (
                                        <View key={idx} style={styles.notifItem}>
                                            <MCIcon name="information-outline" size={20} color="#f59e0b" style={{ marginRight: 8 }} />
                                            <View style={{ flex: 1 }}>
                                                <Text style={{ fontWeight: 'bold', color: '#111' }}>{item.Title}</Text>
                                                <Text style={{ color: '#444', fontSize: 13 }}>{item.Detail}</Text>
                                                <Text style={{ color: '#888', fontSize: 11, marginTop: 2 }}>{new Date(item.Date).toLocaleString()}</Text>
                                            </View>
                                        </View>
                                    ))
                                )}
                            </ScrollView>
                        </View>
                    )}

                    {/* ── WHITE CARD ── */}
                    <View style={styles.card}>

                        {/* ── Menu Button + Dropdown ── */}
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
                                            onPress={() => handleMenuClick(item)}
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
                        <Text style={styles.sectionTitle}>Delete Data</Text>

                        {/* ── Warning Box ── */}
                        <View style={styles.warningBox}>
                            <MCIcon name="alert-outline" size={28} color={RED_ACCENT} style={{ marginRight: 10 }} />
                            <View style={{ flex: 1 }}>
                                <Text style={styles.warningTitle}>Warning: Permanent Data Erasure</Text>
                                <Text style={styles.warningText}>
                                    This action will permanently delete all dynamic data from the database (Attendance, Timetable, Students, Teachers, Enrollments, Requests). Table schemas and structure will be preserved.
                                </Text>
                            </View>
                        </View>

                        {/* ── Auth Form ── */}
                        <View style={styles.formCard}>
                            <Text style={styles.formTitle}>Admin Authorization Required</Text>
                            <Text style={styles.formSubtitle}>Enter your admin credentials to confirm database clear operation.</Text>

                            <View style={styles.inputGroup}>
                                <Text style={styles.inputLabel}>Admin Username / Email</Text>
                                <View style={styles.inputWrapper}>
                                    <MCIcon name="account-outline" size={20} color={GRAY_TEXT} style={styles.inputIcon} />
                                    <TextInput
                                        style={styles.input}
                                        placeholder="admin@biit.edu.pk"
                                        placeholderTextColor="#9ca3af"
                                        value={username}
                                        onChangeText={setUsername}
                                        autoCapitalize="none"
                                    />
                                </View>
                            </View>

                            <View style={styles.inputGroup}>
                                <Text style={styles.inputLabel}>Admin Password</Text>
                                <View style={styles.inputWrapper}>
                                    <MCIcon name="lock-outline" size={20} color={GRAY_TEXT} style={styles.inputIcon} />
                                    <TextInput
                                        style={styles.input}
                                        placeholder="Enter admin password"
                                        placeholderTextColor="#9ca3af"
                                        secureTextEntry
                                        value={password}
                                        onChangeText={setPassword}
                                    />
                                </View>
                            </View>

                            {/* Delete Button */}
                            <TouchableOpacity
                                style={[styles.deleteBtn, loading && { opacity: 0.7 }]}
                                onPress={handleDeleteData}
                                disabled={loading}
                            >
                                {loading ? (
                                    <ActivityIndicator color={WHITE} style={{ marginRight: 8 }} />
                                ) : (
                                    <MCIcon name="trash-can-outline" size={20} color={WHITE} style={{ marginRight: 8 }} />
                                )}
                                <Text style={styles.deleteBtnText}>{loading ? "Clearing Database..." : "Delete All Data"}</Text>
                            </TouchableOpacity>
                        </View>

                    </View>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
};

export default AdminScreen4_DeleteData;

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: GREEN_DARK },
    overlay: { flex: 1, paddingHorizontal: 15, paddingTop: 50, backgroundColor: GREEN_DARK },

    headerContainer: {
        width: "100%",
        marginBottom: 20,
        backgroundColor: GREEN_CARD,
        borderRadius: 15,
        overflow: "hidden",
    },
    logoWrapper: {
        flexDirection: "row",
        alignItems: "center",
        padding: 15,
        paddingLeft: 20,
    },
    logo: { width: 50, height: 50, borderRadius: 25, overflow: "hidden", marginRight: 10 },
    textContainer: { flex: 1 },
    instituteName: { fontSize: 14, fontWeight: "bold", color: WHITE },
    attendancePortal: { fontSize: 12, color: WHITE, fontWeight: "bold" },
    bellBtn: { padding: 8, backgroundColor: "rgba(255,255,255,0.2)", borderRadius: 20, position: 'relative' },
    badge: { position: 'absolute', top: -4, right: -4, backgroundColor: RED_ACCENT, borderRadius: 10, width: 18, height: 18, justifyContent: 'center', alignItems: 'center' },
    badgeText: { color: WHITE, fontSize: 10, fontWeight: 'bold' },

    notifCard: { backgroundColor: GREEN_MID, borderRadius: 12, marginBottom: 15, overflow: 'hidden' },
    notifHeader: { flexDirection: 'row', justifyContent: 'space-between', padding: 12, backgroundColor: GREEN_DARK, alignItems: 'center' },
    notifTitle: { color: WHITE, fontWeight: 'bold', fontSize: 16 },
    notifItem: { backgroundColor: WHITE, borderRadius: 8, padding: 10, marginBottom: 8, flexDirection: 'row', alignItems: 'flex-start' },

    card: {
        width: "100%",
        backgroundColor: WHITE,
        borderRadius: 12,
        paddingHorizontal: 20,
        paddingBottom: 30,
        paddingTop: 20,
        alignSelf: "center",
    },
    menuSection: { marginBottom: 18, zIndex: 10 },
    menuButton: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: GREEN_MID,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 25,
        alignSelf: "flex-start",
    },
    menuButtonText: { color: WHITE, fontSize: 15, fontWeight: "600" },
    dropdown: {
        backgroundColor: "#2a8c4a",
        borderRadius: 10,
        marginTop: 6,
        paddingVertical: 6,
        elevation: 6,
        width: "100%",
    },
    dropdownItem: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 11,
        paddingHorizontal: 14,
        borderRadius: 8,
    },
    dropdownItemPressed: { backgroundColor: GREEN_CARD },
    dropdownText: { color: WHITE, fontSize: 15 },

    pageTitle: { fontSize: 24, fontWeight: "bold", color: GREEN_MID, marginBottom: 4 },
    sectionTitle: { fontSize: 18, fontWeight: "700", color: BLACK_TEXT, marginBottom: 16 },

    warningBox: {
        flexDirection: 'row',
        backgroundColor: '#fef2f2',
        borderWidth: 1,
        borderColor: '#fca5a5',
        borderRadius: 12,
        padding: 15,
        marginBottom: 20,
        alignItems: 'flex-start'
    },
    warningTitle: { fontSize: 15, fontWeight: 'bold', color: RED_ACCENT, marginBottom: 4 },
    warningText: { fontSize: 13, color: '#7f1d1d', lineHeight: 18 },

    formCard: {
        backgroundColor: '#f9fafb',
        borderWidth: 1,
        borderColor: '#e5e7eb',
        borderRadius: 12,
        padding: 16
    },
    formTitle: { fontSize: 16, fontWeight: 'bold', color: BLACK_TEXT, marginBottom: 4 },
    formSubtitle: { fontSize: 13, color: GRAY_TEXT, marginBottom: 16 },

    inputGroup: { marginBottom: 16 },
    inputLabel: { fontSize: 14, fontWeight: '600', color: BLACK_TEXT, marginBottom: 6 },
    inputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: WHITE,
        borderWidth: 1,
        borderColor: '#d1d5db',
        borderRadius: 10,
        paddingHorizontal: 12,
    },
    inputIcon: { marginRight: 8 },
    input: { flex: 1, paddingVertical: 12, fontSize: 14, color: BLACK_TEXT },

    deleteBtn: {
        flexDirection: 'row',
        backgroundColor: RED_ACCENT,
        borderRadius: 10,
        paddingVertical: 14,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 10
    },
    deleteBtnText: { color: WHITE, fontWeight: 'bold', fontSize: 16 }
});
