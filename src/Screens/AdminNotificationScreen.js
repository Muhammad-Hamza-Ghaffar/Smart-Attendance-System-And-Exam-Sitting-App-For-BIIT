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
import Feather from "react-native-vector-icons/Feather";
import Ionicons from "react-native-vector-icons/Ionicons";
import { fetchApi } from "../services/api";

const getAlertKey = (item, idx) => {
    if (item.AlertKey) return item.AlertKey;
    return `Admin_${item.Type || "Item"}_${item.Id || idx}`;
};

const AdminNotificationScreen = ({ navigation }) => {
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isSelectionMode, setIsSelectionMode] = useState(false);
    const [selectedKeys, setSelectedKeys] = useState(new Set());
    const [deleting, setDeleting] = useState(false);

    useFocusEffect(
        useCallback(() => {
            loadNotifications();
        }, [])
    );

    const loadNotifications = async () => {
        try {
            setLoading(true);
            const data = await fetchApi("/api/admin/notifications");
            const list = Array.isArray(data) ? data : [];
            setNotifications(list.map((item, idx) => ({ ...item, alertKey: getAlertKey(item, idx) })));
        } catch (err) {
            console.log("Failed to load admin notifications:", err);
        } finally {
            setLoading(false);
        }
    };

    const toggleSelect = (key) => {
        setSelectedKeys((prev) => {
            const next = new Set(prev);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });
    };

    const handleSelectAll = () => {
        if (selectedKeys.size === notifications.length) {
            setSelectedKeys(new Set());
        } else {
            setSelectedKeys(new Set(notifications.map((n) => n.alertKey)));
        }
    };

    const handleDeleteSelected = async () => {
        if (selectedKeys.size === 0) {
            Alert.alert("No Selection", "Please select at least one notification to delete.");
            return;
        }
        const keysArray = Array.from(selectedKeys);
        Alert.alert(
            "Delete Notifications",
            `Delete ${keysArray.length} selected notification(s)?`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            setDeleting(true);
                            await fetchApi("/api/admin/notifications/delete", {
                                method: "POST",
                                body: JSON.stringify({ keys: keysArray }),
                            });
                            setNotifications((prev) => prev.filter((n) => !selectedKeys.has(n.alertKey)));
                            setSelectedKeys(new Set());
                            setIsSelectionMode(false);
                        } catch (err) {
                            Alert.alert("Error", err.message || "Failed to delete notifications.");
                        } finally {
                            setDeleting(false);
                        }
                    },
                },
            ]
        );
    };

    const handleDeleteSingle = (item) => {
        Alert.alert(
            "Delete Notification",
            "Remove this notification?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await fetchApi("/api/admin/notifications/delete", {
                                method: "POST",
                                body: JSON.stringify({ keys: [item.alertKey] }),
                            });
                            setNotifications((prev) => prev.filter((n) => n.alertKey !== item.alertKey));
                        } catch (err) {
                            Alert.alert("Error", err.message || "Failed to delete notification.");
                        }
                    },
                },
            ]
        );
    };

    const handleClearAll = () => {
        if (notifications.length === 0) return;
        Alert.alert(
            "Clear All Notifications",
            "Are you sure you want to clear all admin notifications?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Clear All",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            setDeleting(true);
                            await fetchApi("/api/admin/notifications/clear", {
                                method: "POST",
                                body: JSON.stringify({ keys: notifications.map((n) => n.alertKey) }),
                            });
                            setNotifications([]);
                            setSelectedKeys(new Set());
                            setIsSelectionMode(false);
                        } catch (err) {
                            Alert.alert("Error", err.message || "Failed to clear notifications.");
                        } finally {
                            setDeleting(false);
                        }
                    },
                },
            ]
        );
    };

    const getCardStyle = (item) => {
        if (item.Type === "Cancelled") return { border: "#ef4444", bg: "#fef2f2", icon: "cancel", iconColor: "#dc2626" };
        if (item.Type === "Swap") return { border: "#3b82f6", bg: "#eff6ff", icon: "swap-horizontal", iconColor: "#2563eb" };
        if (item.Status === "Confirmed") return { border: "#16a34a", bg: "#f0fdf4", icon: "check-circle-outline", iconColor: "#16a34a" };
        return { border: "#f59e0b", bg: "#fffbeb", icon: "calendar-clock", iconColor: "#d97706" };
    };

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#176734" />

            {/* Header */}
            <View style={styles.headerContainer}>
                <View style={styles.headerRow}>
                    <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                        <Ionicons name="arrow-back" size={22} color="#fff" />
                    </TouchableOpacity>
                    <Image source={require("../assets/images/logo_biit.png")} style={styles.logo} />
                    <View style={{ flex: 1 }}>
                        <Text style={styles.headerTitle}>Admin Notifications</Text>
                        <Text style={styles.headerSub}>{notifications.length} Notification(s)</Text>
                    </View>
                </View>
            </View>

            {/* White Content Card */}
            <View style={styles.card}>
                {/* Action Toolbar */}
                <View style={styles.toolbar}>
                    {isSelectionMode ? (
                        <>
                            <TouchableOpacity style={styles.toolBtn} onPress={handleSelectAll}>
                                <MaterialCommunityIcons
                                    name={selectedKeys.size === notifications.length && notifications.length > 0 ? "checkbox-marked" : "checkbox-blank-outline"}
                                    size={18}
                                    color="#176734"
                                />
                                <Text style={styles.toolBtnText}>
                                    {selectedKeys.size === notifications.length ? "Deselect All" : "Select All"}
                                </Text>
                            </TouchableOpacity>

                            <View style={{ flexDirection: "row", gap: 8 }}>
                                <TouchableOpacity
                                    style={[styles.deleteSelectedBtn, selectedKeys.size === 0 && { opacity: 0.5 }]}
                                    onPress={handleDeleteSelected}
                                    disabled={deleting || selectedKeys.size === 0}
                                >
                                    <Feather name="trash-2" size={15} color="#fff" />
                                    <Text style={styles.deleteSelectedText}>Delete ({selectedKeys.size})</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.cancelSelectBtn}
                                    onPress={() => {
                                        setIsSelectionMode(false);
                                        setSelectedKeys(new Set());
                                    }}
                                >
                                    <Text style={styles.cancelSelectText}>Cancel</Text>
                                </TouchableOpacity>
                            </View>
                        </>
                    ) : (
                        <>
                            <TouchableOpacity
                                style={[styles.toolBtn, notifications.length === 0 && { opacity: 0.4 }]}
                                onPress={() => notifications.length > 0 && setIsSelectionMode(true)}
                                disabled={notifications.length === 0}
                            >
                                <MaterialCommunityIcons name="checkbox-multiple-marked-outline" size={18} color="#176734" />
                                <Text style={styles.toolBtnText}>Select</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[styles.clearAllBtn, notifications.length === 0 && { opacity: 0.4 }]}
                                onPress={handleClearAll}
                                disabled={notifications.length === 0 || deleting}
                            >
                                <Feather name="trash-2" size={15} color="#dc2626" />
                                <Text style={styles.clearAllText}>Clear All</Text>
                            </TouchableOpacity>
                        </>
                    )}
                </View>

                {loading ? (
                    <View style={styles.centerBox}>
                        <ActivityIndicator size="large" color="#176734" />
                        <Text style={{ marginTop: 10, color: "#6b7280" }}>Loading notifications...</Text>
                    </View>
                ) : notifications.length === 0 ? (
                    <View style={styles.centerBox}>
                        <MaterialCommunityIcons name="bell-off-outline" size={48} color="#9ca3af" />
                        <Text style={styles.emptyTitle}>No Notifications</Text>
                        <Text style={styles.emptySub}>All caught up! New reschedule, cancel, and swap alerts will appear here.</Text>
                    </View>
                ) : (
                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }}>
                        {notifications.map((item) => {
                            const isSelected = selectedKeys.has(item.alertKey);
                            const theme = getCardStyle(item);
                            return (
                                <TouchableOpacity
                                    key={item.alertKey}
                                    activeOpacity={0.85}
                                    onPress={() => isSelectionMode && toggleSelect(item.alertKey)}
                                    onLongPress={() => {
                                        if (!isSelectionMode) {
                                            setIsSelectionMode(true);
                                            setSelectedKeys(new Set([item.alertKey]));
                                        }
                                    }}
                                    style={[
                                        styles.notifCard,
                                        {
                                            borderColor: isSelected ? "#176734" : theme.border,
                                            backgroundColor: isSelected ? "#f0fdf4" : theme.bg,
                                            borderWidth: isSelected ? 2 : 1,
                                        },
                                    ]}
                                >
                                    <View style={styles.cardRow}>
                                        {isSelectionMode && (
                                            <TouchableOpacity onPress={() => toggleSelect(item.alertKey)} style={{ marginRight: 10, marginTop: 2 }}>
                                                <MaterialCommunityIcons
                                                    name={isSelected ? "checkbox-marked" : "checkbox-blank-outline"}
                                                    size={22}
                                                    color={isSelected ? "#176734" : "#9ca3af"}
                                                />
                                            </TouchableOpacity>
                                        )}

                                        <MaterialCommunityIcons
                                            name={theme.icon}
                                            size={22}
                                            color={theme.iconColor}
                                            style={{ marginRight: 10, marginTop: 2 }}
                                        />

                                        <View style={{ flex: 1 }}>
                                            <View style={styles.cardTitleRow}>
                                                <Text style={styles.cardTitle}>{item.Title}</Text>
                                                {!isSelectionMode && (
                                                    <TouchableOpacity
                                                        onPress={() => handleDeleteSingle(item)}
                                                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                                    >
                                                        <Feather name="trash-2" size={16} color="#9ca3af" />
                                                    </TouchableOpacity>
                                                )}
                                            </View>

                                            <Text style={styles.cardDetail}>{item.Detail}</Text>

                                            <View style={styles.cardFooter}>
                                                <Text style={styles.cardDate}>
                                                    {item.Date ? new Date(item.Date).toLocaleString() : ""}
                                                </Text>
                                                {item.SlotType ? (
                                                    <View style={styles.slotBadge}>
                                                        <Text style={styles.slotBadgeText}>{item.SlotType}</Text>
                                                    </View>
                                                ) : null}
                                            </View>
                                        </View>
                                    </View>
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>
                )}
            </View>
        </SafeAreaView>
    );
};

export default AdminNotificationScreen;

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#176734" },
    headerContainer: {
        backgroundColor: "#1c7a3e",
        paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 28) + 12 : 16,
        paddingBottom: 16,
        paddingHorizontal: 16,
    },
    headerRow: { flexDirection: "row", alignItems: "center" },
    backBtn: {
        backgroundColor: "rgba(255,255,255,0.18)",
        padding: 8,
        borderRadius: 10,
        marginRight: 10,
    },
    logo: { width: 42, height: 42, borderRadius: 21, marginRight: 10 },
    headerTitle: { color: "#fff", fontSize: 18, fontWeight: "bold" },
    headerSub: { color: "#d1fae5", fontSize: 12, marginTop: 2 },
    card: {
        flex: 1,
        backgroundColor: "#fff",
        borderTopLeftRadius: 22,
        borderTopRightRadius: 22,
        paddingHorizontal: 16,
        paddingTop: 14,
    },
    toolbar: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingBottom: 12,
        marginBottom: 10,
        borderBottomWidth: 1,
        borderBottomColor: "#f3f4f6",
    },
    toolBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: "#f0fdf4",
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: "#bbf7d0",
    },
    toolBtnText: { color: "#176734", fontWeight: "600", fontSize: 13 },
    clearAllBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        backgroundColor: "#fef2f2",
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: "#fecaca",
    },
    clearAllText: { color: "#dc2626", fontWeight: "600", fontSize: 13 },
    deleteSelectedBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        backgroundColor: "#dc2626",
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 8,
    },
    deleteSelectedText: { color: "#fff", fontWeight: "700", fontSize: 13 },
    cancelSelectBtn: {
        backgroundColor: "#f3f4f6",
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 8,
    },
    cancelSelectText: { color: "#374151", fontWeight: "600", fontSize: 13 },
    centerBox: { flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 24 },
    emptyTitle: { fontSize: 17, fontWeight: "700", color: "#374151", marginTop: 12 },
    emptySub: { fontSize: 13, color: "#6b7280", textAlign: "center", marginTop: 4 },
    notifCard: {
        borderRadius: 12,
        padding: 12,
        marginBottom: 10,
    },
    cardRow: { flexDirection: "row", alignItems: "flex-start" },
    cardTitleRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 4,
    },
    cardTitle: { fontSize: 14, fontWeight: "700", color: "#111827", flex: 1, marginRight: 8 },
    cardDetail: { fontSize: 13, color: "#374151", lineHeight: 18 },
    cardFooter: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginTop: 8,
    },
    cardDate: { fontSize: 11, color: "#6b7280" },
    slotBadge: {
        backgroundColor: "#e0f2fe",
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 6,
    },
    slotBadgeText: { fontSize: 10, fontWeight: "700", color: "#0369a1" },
});

