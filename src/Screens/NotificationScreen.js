import React, { useState, useEffect, useCallback } from "react";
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
    Alert
} from "react-native";
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import Feather from 'react-native-vector-icons/Feather';
import Ionicons from 'react-native-vector-icons/Ionicons';

const getItemKey = (item, idx) => {
    if (item.Type === 'General') return `General_${item.NotId || item.RequestId || idx}`;
    if (item.Type === 'Swap') return `Swap_${item.SwapId || idx}`;
    if (item.Type === 'AttendanceLock') return `AttendanceLock_${item.AlertKey || item.SectionName || ''}_${item.Date || idx}`;
    if (item.Type === 'Recheck') return `Recheck_${item.RequestId || idx}`;
    return `Item_${item.RequestId || idx}`;
};

const RequestCard = ({
    req,
    onAction,
    onSwapAction,
    isSelectionMode,
    isSelected,
    onToggleSelect,
    onClearSingle
}) => {
    // ── GENERAL NOTIFICATION CARD ──
    if (req.Type === 'General') {
        const isUnread = req.Status === 'Unread';
        return (
            <TouchableOpacity
                activeOpacity={isSelectionMode ? 0.75 : 1}
                onPress={() => isSelectionMode && onToggleSelect(req.itemKey)}
                style={[
                    styles.timetablecard,
                    {
                        borderColor: isSelected ? '#176734' : (isUnread ? '#3b82f6' : '#d1d5db'),
                        backgroundColor: isSelected ? '#f0fdf4' : (isUnread ? '#eff6ff' : '#ffffff'),
                        borderWidth: isSelected ? 2 : 1
                    }
                ]}
            >
                <View style={styles.cardInner}>
                    {isSelectionMode && (
                        <TouchableOpacity onPress={() => onToggleSelect(req.itemKey)} style={styles.checkboxWrapper}>
                            <MaterialCommunityIcons
                                name={isSelected ? "checkbox-marked" : "checkbox-blank-outline"}
                                size={22}
                                color={isSelected ? "#176734" : "#9ca3af"}
                            />
                        </TouchableOpacity>
                    )}

                    <View style={{ flex: 1 }}>
                        <View style={styles.cardHeaderRow}>
                            <View style={styles.titleWithIcon}>
                                <MaterialCommunityIcons name="bell-ring-outline" size={18} color="#2563eb" />
                                <Text style={styles.studentName} numberOfLines={1}>{req.Title || "Notification"}</Text>
                            </View>
                            <View style={styles.headerRightControls}>
                                <View style={[styles.statusBadge, { backgroundColor: isUnread ? '#dbeafe' : '#f3f4f6' }]}>
                                    <Text style={[styles.statusText, { color: isUnread ? '#1e40af' : '#6b7280' }]}>
                                        {req.Status || "Notice"}
                                    </Text>
                                </View>
                                {!isSelectionMode && (
                                    <TouchableOpacity
                                        onPress={() => onClearSingle(req)}
                                        style={styles.trashBtn}
                                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                    >
                                        <Feather name="trash-2" size={16} color="#9ca3af" />
                                    </TouchableOpacity>
                                )}
                            </View>
                        </View>

                        <Text style={styles.messageText}>{req.Message}</Text>

                        {req.Date ? (
                            <View style={styles.dateRow}>
                                <Feather name="clock" color="#6b7280" size={12} />
                                <Text style={styles.attDate}>{req.Date}</Text>
                            </View>
                        ) : null}
                    </View>
                </View>
            </TouchableOpacity>
        );
    }

    // ── ATTENDANCE LOCK / WARNING CARD ──
    if (req.Type === 'AttendanceLock') {
        const isPermanentlyLocked = req.Status === 'Locked';
        return (
            <TouchableOpacity
                activeOpacity={isSelectionMode ? 0.75 : 1}
                onPress={() => isSelectionMode && onToggleSelect(req.itemKey)}
                style={[
                    styles.timetablecard,
                    {
                        borderColor: isSelected ? '#176734' : (isPermanentlyLocked ? '#ef4444' : '#f59e0b'),
                        backgroundColor: isSelected ? '#f0fdf4' : (isPermanentlyLocked ? '#fef2f2' : '#fffbeb'),
                        borderWidth: isSelected ? 2 : 1
                    }
                ]}
            >
                <View style={styles.cardInner}>
                    {isSelectionMode && (
                        <TouchableOpacity onPress={() => onToggleSelect(req.itemKey)} style={styles.checkboxWrapper}>
                            <MaterialCommunityIcons
                                name={isSelected ? "checkbox-marked" : "checkbox-blank-outline"}
                                size={22}
                                color={isSelected ? "#176734" : "#9ca3af"}
                            />
                        </TouchableOpacity>
                    )}

                    <View style={{ flex: 1 }}>
                        <View style={styles.cardHeaderRow}>
                            <View style={styles.titleWithIcon}>
                                <MaterialCommunityIcons
                                    name={isPermanentlyLocked ? "lock-alert-outline" : "clock-alert-outline"}
                                    size={18}
                                    color={isPermanentlyLocked ? "#b91c1c" : "#b45309"}
                                />
                                <Text style={[styles.studentName, { color: isPermanentlyLocked ? '#b91c1c' : '#b45309' }]}>
                                    {isPermanentlyLocked ? "Attendance Locked" : "Attendance Pending Warning"}
                                </Text>
                            </View>
                            <View style={styles.headerRightControls}>
                                <View style={[styles.statusBadge, { backgroundColor: isPermanentlyLocked ? '#fee2e2' : '#fef3c7' }]}>
                                    <Text style={[styles.statusText, { color: isPermanentlyLocked ? '#991b1b' : '#92400e' }]}>{req.Status}</Text>
                                </View>
                                {!isSelectionMode && (
                                    <TouchableOpacity
                                        onPress={() => onClearSingle(req)}
                                        style={styles.trashBtn}
                                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                    >
                                        <Feather name="trash-2" size={16} color="#9ca3af" />
                                    </TouchableOpacity>
                                )}
                            </View>
                        </View>

                        <Text style={styles.messageText}>{req.Message}</Text>

                        <View style={styles.courseRow}>
                            <Text style={styles.courseName}>{req.Subject || req.CourseName}</Text>
                            <Text style={styles.dot}>•</Text>
                            <Text style={styles.sectionName}>{req.Section || req.SectionName}</Text>
                            {req.Time ? (
                                <>
                                    <Text style={styles.dot}>•</Text>
                                    <View style={styles.dateRow}>
                                        <Feather name="clock" color="#666" size={12} />
                                        <Text style={styles.attDate}>{req.Time}</Text>
                                    </View>
                                </>
                            ) : null}
                        </View>
                    </View>
                </View>
            </TouchableOpacity>
        );
    }

    // ── CLASS SWAP REQUEST CARD ──
    if (req.Type === 'Swap') {
        const isIncoming = req.Direction === 'Incoming';
        const partnerName = isIncoming
            ? (req.RequesterName || req.PartnerName || "Another Teacher")
            : (req.TargetName || req.PartnerName || "Another Teacher");

        return (
            <TouchableOpacity
                activeOpacity={isSelectionMode ? 0.75 : 1}
                onPress={() => isSelectionMode && onToggleSelect(req.itemKey)}
                style={[
                    styles.timetablecard,
                    req.Status !== 'Pending' && { backgroundColor: '#f9fafb', borderColor: '#d1d5db' },
                    isSelected && { borderColor: '#176734', backgroundColor: '#f0fdf4', borderWidth: 2 }
                ]}
            >
                <View style={styles.cardInner}>
                    {isSelectionMode && (
                        <TouchableOpacity onPress={() => onToggleSelect(req.itemKey)} style={styles.checkboxWrapper}>
                            <MaterialCommunityIcons
                                name={isSelected ? "checkbox-marked" : "checkbox-blank-outline"}
                                size={22}
                                color={isSelected ? "#176734" : "#9ca3af"}
                            />
                        </TouchableOpacity>
                    )}

                    <View style={{ flex: 1 }}>
                        <View style={styles.cardHeaderRow}>
                            <View style={styles.titleWithIcon}>
                                <MaterialCommunityIcons
                                    name="swap-horizontal-bold"
                                    size={18}
                                    color={isIncoming ? "#166534" : "#2563eb"}
                                />
                                <Text style={styles.studentName}>
                                    {isIncoming ? "Incoming Class Swap" : "Outgoing Class Swap"}
                                </Text>
                            </View>
                            <View style={styles.headerRightControls}>
                                <View style={[styles.statusBadge, { backgroundColor: req.Status === 'Pending' ? '#fff7ed' : (req.Status === 'Accepted' ? '#f0fdf4' : '#fef2f2') }]}>
                                    <Text style={[styles.statusText, { color: req.Status === 'Pending' ? '#9a3412' : (req.Status === 'Accepted' ? '#166534' : '#dc2626') }]}>
                                        {req.Status}
                                    </Text>
                                </View>
                                {!isSelectionMode && (
                                    <TouchableOpacity
                                        onPress={() => onClearSingle(req)}
                                        style={styles.trashBtn}
                                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                    >
                                        <Feather name="trash-2" size={16} color="#9ca3af" />
                                    </TouchableOpacity>
                                )}
                            </View>
                        </View>

                        <Text style={styles.requesterText}>
                            {isIncoming ? "From: " : "Sent to: "}
                            <Text style={{ color: '#176734', fontWeight: 'bold' }}>{partnerName}</Text>
                        </Text>

                        <View style={styles.courseRow}>
                            <Text style={styles.courseName}>{req.Subject}</Text>
                            <Text style={styles.dot}>•</Text>
                            <Text style={styles.sectionName}>{req.Section}</Text>
                            <Text style={styles.dot}>•</Text>
                            <View style={styles.dateRow}>
                                <Feather name="clock" color="#666" size={12} />
                                <Text style={styles.attDate}>{req.Time}</Text>
                            </View>
                        </View>

                        <Text style={styles.requestedOn}>
                            Swap Date: {req.SwapDate}
                        </Text>

                        {/* Only recipient of incoming swap can Accept/Reject when Pending */}
                        {isIncoming && req.Status === 'Pending' && !isSelectionMode && (
                            <View style={styles.btnRow}>
                                <TouchableOpacity
                                    style={styles.approveBtn}
                                    onPress={() => onSwapAction(req.SwapId, 'Accepted')}
                                >
                                    <Ionicons name="checkmark" color="#fff" size={18} />
                                    <Text style={styles.btnText}>Accept Swap</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.rejectBtn}
                                    onPress={() => onSwapAction(req.SwapId, 'Rejected')}
                                >
                                    <Ionicons name="close" color="#fff" size={18} />
                                    <Text style={styles.btnText}>Reject</Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>
                </View>
            </TouchableOpacity>
        );
    }

    // ── STUDENT RECHECK REQUEST CARD (DEFAULT) ──
    return (
        <TouchableOpacity
            activeOpacity={isSelectionMode ? 0.75 : 1}
            onPress={() => isSelectionMode && onToggleSelect(req.itemKey)}
            style={[
                styles.timetablecard,
                req.Status !== 'Pending' && { backgroundColor: '#f9fafb', borderColor: '#d1d5db' },
                isSelected && { borderColor: '#176734', backgroundColor: '#f0fdf4', borderWidth: 2 }
            ]}
        >
            <View style={styles.cardInner}>
                {isSelectionMode && (
                    <TouchableOpacity onPress={() => onToggleSelect(req.itemKey)} style={styles.checkboxWrapper}>
                        <MaterialCommunityIcons
                            name={isSelected ? "checkbox-marked" : "checkbox-blank-outline"}
                            size={22}
                            color={isSelected ? "#176734" : "#9ca3af"}
                        />
                    </TouchableOpacity>
                )}

                <View style={{ flex: 1 }}>
                    <View style={styles.cardHeaderRow}>
                        <View style={styles.titleWithIcon}>
                            <MaterialCommunityIcons name="account-check-outline" size={18} color="#176734" />
                            <Text style={styles.studentName}>{req.StudentName || "Student Request"}</Text>
                        </View>
                        <View style={styles.headerRightControls}>
                            <View style={[styles.statusBadge, { backgroundColor: req.Status === 'Pending' ? '#fff7ed' : '#f0fdf4' }]}>
                                <Text style={[styles.statusText, { color: req.Status === 'Pending' ? '#9a3412' : '#166534' }]}>{req.Status}</Text>
                            </View>
                            {!isSelectionMode && (
                                <TouchableOpacity
                                    onPress={() => onClearSingle(req)}
                                    style={styles.trashBtn}
                                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                >
                                    <Feather name="trash-2" size={16} color="#9ca3af" />
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>

                    {req.StudentId ? <Text style={styles.rollNo}>ID: {req.StudentId}</Text> : null}

                    <View style={styles.courseRow}>
                        <Text style={styles.courseName}>{req.CourseName || req.Subject}</Text>
                        <Text style={styles.dot}>•</Text>
                        <Text style={styles.sectionName}>{req.SectionName || req.Section}</Text>
                        {req.AttDate ? (
                            <>
                                <Text style={styles.dot}>•</Text>
                                <View style={styles.dateRow}>
                                    <Feather name="clock" color="#666" size={12} />
                                    <Text style={styles.attDate}>{new Date(req.AttDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</Text>
                                </View>
                            </>
                        ) : null}
                    </View>

                    {req.RequestDate ? (
                        <Text style={styles.requestedOn}>
                            Requested on {new Date(req.RequestDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </Text>
                    ) : null}

                    {req.Status === 'Pending' && !isSelectionMode && (
                        <View style={styles.btnRow}>
                            <TouchableOpacity
                                style={styles.approveBtn}
                                onPress={() => onAction(req.RequestId, req.AttId, 'Approved')}
                            >
                                <Ionicons name="checkmark" color="#fff" size={18} />
                                <Text style={styles.btnText}>Approve</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={styles.rejectBtn}
                                onPress={() => onAction(req.RequestId, req.AttId, 'Rejected')}
                            >
                                <Ionicons name="close" color="#fff" size={18} />
                                <Text style={styles.btnText}>Reject</Text>
                            </TouchableOpacity>
                        </View>
                    )}
                </View>
            </View>
        </TouchableOpacity>
    );
};

const NotificationScreen = ({ route, navigation }) => {
    const { user } = route.params || {};
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isClearing, setIsClearing] = useState(false);

    // Multi-select state
    const [isSelectionMode, setIsSelectionMode] = useState(false);
    const [selectedKeys, setSelectedKeys] = useState(new Set());

    const activeTeacherId = user?.id || user?.Tid || 1;

    useEffect(() => {
        fetchRequests();
    }, [activeTeacherId]);

    const fetchRequests = async () => {
        try {
            setLoading(true);
            const { fetchApi } = require("../services/api");

            // Mark general notifications read when visiting
            try {
                await fetchApi(`/api/teacher/${activeTeacherId}/notifications/mark-read`, { method: 'POST' });
            } catch (e) { }

            // Fetch Recheck requests, general notifications & attendance warnings
            const data = await fetchApi(`/api/teacher/${activeTeacherId}/requests`);

            // Fetch Swap requests
            let swaps = [];
            try {
                swaps = await fetchApi(`/api/teacher/${activeTeacherId}/swap-requests`);
            } catch (err) {
                console.log("No swap requests:", err);
            }

            const formattedSwaps = (Array.isArray(swaps) ? swaps : []).map(s => ({ ...s, Type: 'Swap' }));
            const safeData = Array.isArray(data) ? data : [];
            const allItems = [...formattedSwaps, ...safeData];

            const formatted = allItems.map((item, idx) => ({
                ...item,
                itemKey: getItemKey(item, idx)
            }));

            setRequests(formatted);
        } catch (error) {
            console.error("Failed to fetch requests:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleAction = async (requestId, attId, action) => {
        try {
            const { fetchApi } = require("../services/api");
            await fetchApi("/api/teacher/request/respond", {
                method: "POST",
                body: JSON.stringify({
                    RequestId: requestId,
                    AttId: attId,
                    Status: action
                })
            });
            Alert.alert("Success", `Request ${action.toLowerCase()} successfully.`);
            fetchRequests();
        } catch (error) {
            Alert.alert("Error", "Failed to process request.");
        }
    };

    const handleSwapAction = async (swapId, status) => {
        try {
            const { fetchApi } = require("../services/api");
            await fetchApi("/api/teacher/swap/respond", {
                method: "POST",
                body: JSON.stringify({
                    SwapId: swapId,
                    Status: status
                })
            });
            Alert.alert(
                status === 'Accepted' ? "✅ Swap Accepted" : "Swap Rejected",
                status === 'Accepted'
                    ? "Swap request accepted! Requester teacher, students, and admin have been notified."
                    : "Swap request rejected."
            );
            fetchRequests();
        } catch (error) {
            Alert.alert("Error", "Failed to process swap request response.");
        }
    };

    // ── Toggle Item Selection ──
    const handleToggleSelect = (itemKey) => {
        setSelectedKeys(prev => {
            const next = new Set(prev);
            if (next.has(itemKey)) {
                next.delete(itemKey);
            } else {
                next.add(itemKey);
            }
            return next;
        });
    };

    // ── Select All / Deselect All ──
    const handleToggleSelectAll = () => {
        if (selectedKeys.size === requests.length) {
            setSelectedKeys(new Set());
        } else {
            const all = new Set(requests.map(r => r.itemKey));
            setSelectedKeys(all);
        }
    };

    // ── Clear All Notifications ──
    const handleClearAll = () => {
        if (requests.length === 0) return;
        Alert.alert(
            "Clear All Notifications",
            "Are you sure you want to clear all notifications?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Clear All",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            setIsClearing(true);
                            const { fetchApi } = require("../services/api");
                            await fetchApi(`/api/teacher/${activeTeacherId}/notifications/clear`, {
                                method: "POST"
                            });
                            setRequests([]);
                            setSelectedKeys(new Set());
                            setIsSelectionMode(false);
                            Alert.alert("Success", "All notifications cleared.");
                        } catch (error) {
                            Alert.alert("Error", error.message || "Failed to clear notifications.");
                        } finally {
                            setIsClearing(false);
                        }
                    }
                }
            ]
        );
    };

    // ── Clear Selected Notifications ──
    const handleClearSelected = () => {
        if (selectedKeys.size === 0) {
            Alert.alert("No Selection", "Please select at least one notification to clear.");
            return;
        }

        Alert.alert(
            "Clear Selected",
            `Clear ${selectedKeys.size} selected notification(s)?`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: `Clear (${selectedKeys.size})`,
                    style: "destructive",
                    onPress: async () => {
                        try {
                            setIsClearing(true);
                            const { fetchApi } = require("../services/api");
                            const selectedItems = requests.filter(r => selectedKeys.has(r.itemKey));
                            const payload = selectedItems.map(item => ({
                                type: item.Type,
                                id: item.Type === 'General' ? item.NotId : (item.Type === 'Swap' ? item.SwapId : item.RequestId),
                                key: item.AlertKey || `${item.SecId}|${item.Date}`
                            }));

                            await fetchApi(`/api/teacher/${activeTeacherId}/notifications/clear-selected`, {
                                method: "POST",
                                body: JSON.stringify({ items: payload })
                            });

                            setRequests(prev => prev.filter(r => !selectedKeys.has(r.itemKey)));
                            setSelectedKeys(new Set());
                            setIsSelectionMode(false);
                            Alert.alert("Success", `${selectedItems.length} notification(s) cleared.`);
                        } catch (error) {
                            Alert.alert("Error", error.message || "Failed to clear selected notifications.");
                        } finally {
                            setIsClearing(false);
                        }
                    }
                }
            ]
        );
    };

    // ── Clear Single Item ──
    const handleClearSingle = (item) => {
        Alert.alert(
            "Clear Notification",
            "Clear this notification?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Clear",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            const { fetchApi } = require("../services/api");
                            const payload = [{
                                type: item.Type,
                                id: item.Type === 'General' ? item.NotId : (item.Type === 'Swap' ? item.SwapId : item.RequestId),
                                key: item.AlertKey || `${item.SecId}|${item.Date}`
                            }];
                            await fetchApi(`/api/teacher/${activeTeacherId}/notifications/clear-selected`, {
                                method: "POST",
                                body: JSON.stringify({ items: payload })
                            });
                            setRequests(prev => prev.filter(r => r.itemKey !== item.itemKey));
                        } catch (error) {
                            Alert.alert("Error", "Failed to clear notification.");
                        }
                    }
                }
            ]
        );
    };

    const pendingCount = requests.filter(r => r.Status === 'Pending' || r.Status === 'Unread').length;

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#176734" />

            <View style={styles.headerArea}>
                <View style={styles.logoWrapper}>
                    <Image
                        source={require('../assets/images/logo_biit.jpg')}
                        style={styles.logo}
                        resizeMode="contain"
                    />
                    <View style={styles.textContainer}>
                        <Text style={styles.instituteName}>Barani Institute Of Information Technology</Text>
                        <Text style={styles.attendancePortal}>Attendance Portal</Text>
                    </View>
                </View>
            </View>

            <View style={styles.contentCard}>
                {/* Nav Row */}
                <View style={styles.navRow}>
                    <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                        <MaterialCommunityIcons name="arrow-left" color="#176734" size={24} />
                        <Text style={styles.backText}>Back</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.logoutBtn} onPress={() => navigation.replace("Login")}>
                        <MaterialCommunityIcons name="logout" color="#fff" size={18} />
                    </TouchableOpacity>
                </View>

                {/* Title & Subtitle */}
                <View style={{ marginBottom: 12 }}>
                    <Text style={styles.title}>Notifications & Requests</Text>
                    <Text style={styles.subtitle}>Manage notifications, swap requests, and rechecks</Text>
                </View>

                {/* ── ACTION TOOLBAR ── */}
                <View style={styles.actionToolbar}>
                    {!isSelectionMode ? (
                        <>
                            <View style={styles.pendingBadge}>
                                <Text style={styles.pendingText}>{pendingCount} Pending</Text>
                            </View>

                            <View style={styles.toolbarBtnRow}>
                                <TouchableOpacity
                                    style={[styles.toolBtn, styles.selectModeBtn]}
                                    onPress={() => {
                                        setIsSelectionMode(true);
                                        setSelectedKeys(new Set());
                                    }}
                                    disabled={requests.length === 0}
                                    activeOpacity={0.8}
                                >
                                    <MaterialCommunityIcons name="checkbox-multiple-marked-outline" size={16} color="#176734" />
                                    <Text style={styles.selectModeBtnText}>Select</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={[styles.toolBtn, styles.clearAllBtn, (requests.length === 0 || isClearing) && { opacity: 0.5 }]}
                                    onPress={handleClearAll}
                                    disabled={requests.length === 0 || isClearing}
                                    activeOpacity={0.8}
                                >
                                    <Feather name="trash-2" size={15} color="#dc2626" />
                                    <Text style={styles.clearAllBtnText}>Clear All</Text>
                                </TouchableOpacity>
                            </View>
                        </>
                    ) : (
                        <>
                            <TouchableOpacity
                                style={styles.selectAllToggleBtn}
                                onPress={handleToggleSelectAll}
                                activeOpacity={0.8}
                            >
                                <MaterialCommunityIcons
                                    name={selectedKeys.size === requests.length && requests.length > 0 ? "checkbox-marked" : "checkbox-blank-outline"}
                                    size={20}
                                    color="#176734"
                                />
                                <Text style={styles.selectCountText}>
                                    {selectedKeys.size === requests.length && requests.length > 0
                                        ? "Deselect All"
                                        : `Select All (${selectedKeys.size}/${requests.length})`}
                                </Text>
                            </TouchableOpacity>

                            <View style={styles.toolbarBtnRow}>
                                <TouchableOpacity
                                    style={[styles.toolBtn, styles.clearSelectedBtn, selectedKeys.size === 0 && { opacity: 0.5 }]}
                                    onPress={handleClearSelected}
                                    disabled={selectedKeys.size === 0 || isClearing}
                                    activeOpacity={0.8}
                                >
                                    <Feather name="trash-2" size={14} color="#fff" />
                                    <Text style={styles.clearSelectedBtnText}>Clear ({selectedKeys.size})</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={[styles.toolBtn, styles.cancelSelectBtn]}
                                    onPress={() => {
                                        setIsSelectionMode(false);
                                        setSelectedKeys(new Set());
                                    }}
                                    activeOpacity={0.8}
                                >
                                    <Text style={styles.cancelSelectBtnText}>Cancel</Text>
                                </TouchableOpacity>
                            </View>
                        </>
                    )}
                </View>

                {/* ── NOTIFICATIONS LIST ── */}
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
                    {loading ? (
                        <ActivityIndicator size="large" color="#176734" style={{ marginTop: 40 }} />
                    ) : requests.length === 0 ? (
                        <View style={styles.emptyContainer}>
                            <MaterialCommunityIcons name="bell-off-outline" size={56} color="#cbd5e1" />
                            <Text style={styles.emptyTitle}>All Caught Up!</Text>
                            <Text style={styles.emptyText}>No notifications or pending requests found.</Text>
                        </View>
                    ) : (
                        requests.map((req) => (
                            <RequestCard
                                key={req.itemKey}
                                req={req}
                                onAction={handleAction}
                                onSwapAction={handleSwapAction}
                                isSelectionMode={isSelectionMode}
                                isSelected={selectedKeys.has(req.itemKey)}
                                onToggleSelect={handleToggleSelect}
                                onClearSingle={handleClearSingle}
                            />
                        ))
                    )}
                </ScrollView>
            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#176734' },
    headerArea: { padding: 16, paddingTop: 45, backgroundColor: '#176734' },
    logoWrapper: { flexDirection: 'row', alignItems: 'center' },
    logo: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', marginRight: 12 },
    textContainer: { flex: 1 },
    instituteName: { fontSize: 14, fontWeight: 'bold', color: '#fff' },
    attendancePortal: { fontSize: 12, color: '#d4f0dc' },

    contentCard: { flex: 1, backgroundColor: '#fff', borderTopLeftRadius: 25, borderTopRightRadius: 25, paddingHorizontal: 16, paddingTop: 18 },

    navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
    backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    backText: { fontSize: 15, color: '#176734', fontWeight: 'bold' },
    logoutBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#dc2626', justifyContent: 'center', alignItems: 'center' },

    title: { fontSize: 20, fontWeight: 'bold', color: '#176734' },
    subtitle: { fontSize: 12, color: '#666', marginTop: 2 },

    // Action Toolbar
    actionToolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f8fafc', padding: 10, borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 14 },
    pendingBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: '#dcfce7', borderWidth: 1, borderColor: '#86efac' },
    pendingText: { color: '#166534', fontWeight: 'bold', fontSize: 12 },
    toolbarBtnRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
    toolBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
    selectModeBtn: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#176734' },
    selectModeBtnText: { color: '#176734', fontWeight: '600', fontSize: 13 },
    clearAllBtn: { backgroundColor: '#fee2e2', borderWidth: 1, borderColor: '#fca5a5' },
    clearAllBtnText: { color: '#dc2626', fontWeight: 'bold', fontSize: 13 },

    // Select Mode Toolbar
    selectAllToggleBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    selectCountText: { fontSize: 13, fontWeight: '600', color: '#1e293b' },
    clearSelectedBtn: { backgroundColor: '#dc2626' },
    clearSelectedBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
    cancelSelectBtn: { backgroundColor: '#e2e8f0' },
    cancelSelectBtnText: { color: '#475569', fontWeight: '600', fontSize: 12 },

    // Cards
    timetablecard: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 12, elevation: 1 },
    cardInner: { padding: 14, flexDirection: 'row', alignItems: 'flex-start' },
    checkboxWrapper: { marginRight: 10, marginTop: 2 },
    cardHeaderRow: { flexDirection: "row", justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
    titleWithIcon: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, marginRight: 8 },
    headerRightControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    trashBtn: { padding: 4 },
    studentName: { fontSize: 15, fontWeight: 'bold', color: '#111827' },
    statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
    statusText: { fontSize: 11, fontWeight: 'bold' },
    messageText: { fontSize: 13, color: '#374151', marginBottom: 8, lineHeight: 18 },
    requesterText: { fontSize: 13, color: '#4b5563', marginBottom: 6 },
    rollNo: { fontSize: 12, color: '#64748b', marginBottom: 6 },

    courseRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 },
    courseName: { fontSize: 13, color: '#111827', fontWeight: '600' },
    sectionName: { fontSize: 13, color: '#6b7280' },
    dot: { marginHorizontal: 6, color: '#cbd5e1' },
    dateRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    attDate: { fontSize: 12, color: '#6b7280' },

    requestedOn: { fontSize: 11, color: '#94a3b8', marginBottom: 10 },

    btnRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
    approveBtn: { flex: 1, backgroundColor: '#176734', borderRadius: 8, paddingVertical: 8, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
    rejectBtn: { flex: 1, backgroundColor: '#dc2626', borderRadius: 8, paddingVertical: 8, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
    btnText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },

    emptyContainer: { alignItems: 'center', marginTop: 60, paddingHorizontal: 20 },
    emptyTitle: { fontSize: 17, fontWeight: 'bold', color: '#334155', marginTop: 14 },
    emptyText: { color: '#94a3b8', marginTop: 6, fontSize: 14, textAlign: 'center' }
});

export default NotificationScreen;
