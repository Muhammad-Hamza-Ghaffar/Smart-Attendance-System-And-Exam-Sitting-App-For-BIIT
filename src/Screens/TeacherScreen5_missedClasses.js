import React, { useState, useEffect, useCallback, useMemo } from "react";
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
    TextInput,
    RefreshControl,
    TouchableWithoutFeedback,
} from "react-native";
import Icon from 'react-native-vector-icons/MaterialIcons';
import Feather from 'react-native-vector-icons/Feather';
import Ionicons from 'react-native-vector-icons/Ionicons';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { getSessionUser, fetchApi } from '../services/api';

// ── MISSED ATTENDANCE CARD (COMPACT) ──
const MissedAttendanceCard = ({ item, onMarkAttendance }) => {
    const classDate = item.Date ? new Date(item.Date) : new Date();
    const today = new Date();
    const diffTime = today - classDate;
    const daysPassed = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    const isLocked = daysPassed > 7;
    const daysRemaining = 7 - daysPassed;
    const isUrgent = daysPassed >= 4 && !isLocked;
    const formattedDate = item.Date ? item.Date.split('T')[0] : '';

    return (
        <View style={[styles.compactCard, styles.missedCardBorder]}>
            {/* Top row: Date/Time + Status Badge */}
            <View style={styles.cardHeaderRow}>
                <View style={styles.cardDateTimeWrapper}>
                    <Feather name="clock" color="#d97706" size={13} />
                    <Text style={[styles.cardTimeText, { color: "#b45309" }]}>
                        {item.Time || 'Slot N/A'}
                    </Text>
                    <Text style={styles.cardDateText}>• {formattedDate}</Text>
                </View>

                <View style={styles.badgeMissedAtt}>
                    <View style={styles.dotMissedAtt} />
                    <Text style={styles.badgeMissedAttText}>Missed Attendance</Text>
                </View>
            </View>

            {/* Subject and Section Info */}
            <View style={styles.cardBody}>
                <Text style={styles.cardSubjectText} numberOfLines={1}>{item.Subject}</Text>
                <View style={styles.cardMetaRow}>
                    <View style={styles.secBadge}>
                        <Text style={styles.secBadgeText}>{item.Section}</Text>
                    </View>
                    {item.Room && item.Room !== 'N/A' && (
                        <View style={styles.venueBadge}>
                            <Ionicons name="location-outline" color="#4b5563" size={11} />
                            <Text style={styles.venueText}>{item.Room}</Text>
                        </View>
                    )}
                    {isUrgent && (
                        <View style={styles.urgentBadge}>
                            <Text style={styles.urgentText}>⚠️ {daysRemaining}d left</Text>
                        </View>
                    )}
                    {isLocked && (
                        <View style={styles.lockedBadge}>
                            <Text style={styles.lockedText}>🔒 Locked (&gt;7d)</Text>
                        </View>
                    )}
                </View>
            </View>

            {/* Mark Attendance Button */}
            <View style={styles.cardActionRow}>
                <TouchableOpacity
                    style={[styles.markCompactBtn, isLocked && { backgroundColor: '#9ca3af' }]}
                    disabled={isLocked}
                    onPress={() => onMarkAttendance(item)}
                    activeOpacity={0.8}
                >
                    <MaterialCommunityIcons name={isLocked ? "lock" : "checkbox-marked-circle-outline"} size={15} color="#fff" />
                    <Text style={styles.markCompactBtnText}>{isLocked ? "Attendance Locked" : "Mark Attendance"}</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};

// ── CANCELLED CLASS CARD (COMPACT - IN RESCHEDULE TAB) ──
const CancelledClassCard = ({ item, onOpenReschedule, onAcceptReschedule }) => {
    const formattedDate = item.Date ? item.Date.split('T')[0] : '';
    const isProposed = item.RescheduleStatus === 'Proposed';
    const isConfirmed = item.RescheduleStatus === 'Confirmed';
    const slotType = item.SlotType || (item.Subject?.toLowerCase().includes('lab') ? 'Lab' : 'LT');

    return (
        <View style={[styles.compactCard, styles.cancelledCardBorder]}>
            <View style={styles.cardHeaderRow}>
                <View style={styles.cardDateTimeWrapper}>
                    <Feather name="clock" color="#dc2626" size={13} />
                    <Text style={[styles.cardTimeText, { color: "#b91c1c" }]}>
                        {item.Time || 'Slot N/A'}
                    </Text>
                    <Text style={styles.cardDateText}>• {formattedDate}</Text>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <View style={[styles.slotTypeBadge, slotType === 'Lab' ? styles.slotTypeLab : styles.slotTypeLT]}>
                        <Text style={[styles.slotTypeText, slotType === 'Lab' ? styles.slotTypeTextLab : styles.slotTypeTextLT]}>
                            {slotType}
                        </Text>
                    </View>
                    <View style={styles.badgeCancelled}>
                        <View style={styles.dotCancelled} />
                        <Text style={styles.badgeCancelledText}>Cancelled</Text>
                    </View>
                </View>
            </View>

            <View style={styles.cardBody}>
                <Text style={styles.cardSubjectText} numberOfLines={1}>{item.Subject}</Text>
                <View style={styles.cardMetaRow}>
                    <View style={styles.secBadge}>
                        <Text style={styles.secBadgeText}>{item.Section}</Text>
                    </View>
                    {item.Room && item.Room !== 'N/A' && (
                        <View style={styles.venueBadge}>
                            <Ionicons name="location-outline" color="#4b5563" size={11} />
                            <Text style={styles.venueText}>{item.Room}</Text>
                        </View>
                    )}
                </View>

                {Boolean(item.Reason) && (
                    <View style={styles.reasonBox}>
                        <Text style={styles.reasonText}>
                            <Text style={{ fontWeight: 'bold' }}>Reason: </Text>{item.Reason}
                        </Text>
                    </View>
                )}

                {/* Proposed slot display */}
                {isProposed && (
                    <View style={styles.proposedSlotBox}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                            <MaterialCommunityIcons name="calendar-star" size={15} color="#059669" />
                            <Text style={styles.proposedSlotTitle}>Admin Proposed Makeup Slot:</Text>
                        </View>
                        <Text style={styles.proposedSlotDetails}>
                            📅 {item.RescheduledDate}  ⏰ {item.RescheduledTime || 'Time N/A'}  📍 {item.RescheduledVenue || slotType}
                        </Text>
                        {Boolean(item.AdminNote) && (
                            <Text style={styles.proposedAdminNote}>Note: {item.AdminNote}</Text>
                        )}
                    </View>
                )}

                {isConfirmed && (
                    <View style={styles.confirmedSlotBox}>
                        <Ionicons name="checkmark-circle" size={15} color="#166534" />
                        <Text style={styles.confirmedSlotText}>
                            Rescheduled: {item.RescheduledDate} at {item.RescheduledTime} ({item.RescheduledVenue || slotType})
                        </Text>
                    </View>
                )}
            </View>

            <View style={styles.cardActionRow}>
                {isProposed ? (
                    <TouchableOpacity
                        style={styles.acceptReschedBtn}
                        onPress={() => onAcceptReschedule(item)}
                        activeOpacity={0.8}
                    >
                        <Ionicons name="checkmark-done" size={16} color="#fff" />
                        <Text style={styles.acceptReschedBtnText}>Accept Reschedule</Text>
                    </TouchableOpacity>
                ) : isConfirmed ? (
                    <View style={styles.confirmedBadge}>
                        <Text style={styles.confirmedBadgeText}>✓ Confirmed</Text>
                    </View>
                ) : (
                    <View style={styles.reschedPendingBadge}>
                        <MaterialCommunityIcons name="clock-outline" size={14} color="#2563eb" />
                        <Text style={styles.reschedPendingText}>
                            Awaiting Admin Makeup Slot
                        </Text>
                    </View>
                )}
            </View>
        </View>
    );
};

// ── RESCHEDULED CLASS CARD (COMPACT) ──
const RescheduledCard = ({ item }) => {
    const isApproved = item.Status === 'Approved';
    const isRejected = item.Status === 'Rejected';
    const isPending = !isApproved && !isRejected;

    return (
        <View style={[styles.compactCard, { borderLeftColor: '#2563eb', borderLeftWidth: 3.5 }]}>
            <View style={styles.cardHeaderRow}>
                <View style={styles.cardDateTimeWrapper}>
                    <MaterialCommunityIcons name="calendar-clock" color="#2563eb" size={14} />
                    <Text style={[styles.cardTimeText, { color: "#1e40af" }]}>
                        {item.TimeSlot || 'Time N/A'}
                    </Text>
                    <Text style={styles.cardDateText}>• {item.RescheduledDate}</Text>
                </View>

                <View style={[
                    styles.statusPill,
                    isApproved ? styles.statusPillApproved : isRejected ? styles.statusPillRejected : styles.statusPillPending
                ]}>
                    <Text style={[
                        styles.statusPillText,
                        isApproved ? styles.statusTextApproved : isRejected ? styles.statusTextRejected : styles.statusTextPending
                    ]}>
                        {isPending ? 'Pending Admin' : item.Status}
                    </Text>
                </View>
            </View>

            <View style={styles.cardBody}>
                <Text style={styles.cardSubjectText} numberOfLines={1}>{item.Subject}</Text>
                <View style={styles.cardMetaRow}>
                    <View style={styles.secBadge}>
                        <Text style={styles.secBadgeText}>{item.Section}</Text>
                    </View>
                    {item.Venue && item.Venue !== 'N/A' && (
                        <View style={styles.venueBadge}>
                            <Ionicons name="location-outline" color="#4b5563" size={11} />
                            <Text style={styles.venueText}>{item.Venue}</Text>
                        </View>
                    )}
                    <Text style={styles.originalDateNote}>
                        Orig: {item.OriginalDate}
                    </Text>
                </View>
                {item.Reason ? (
                    <Text style={styles.reschedReasonText} numberOfLines={1}>
                        Note: {item.Reason}
                    </Text>
                ) : null}
            </View>
        </View>
    );
};

// ── SWAP REQUEST CARD (COMPACT) ──
const SwapCard = ({ item, onRespond }) => {
    const isAccepted = item.Status === 'Accepted';
    const isRejected = item.Status === 'Rejected';
    const isPending = !isAccepted && !isRejected;
    const isIncoming = item.Direction === 'Incoming';

    return (
        <View style={[styles.compactCard, { borderLeftColor: '#166534', borderLeftWidth: 3.5 }]}>
            <View style={styles.cardHeaderRow}>
                <View style={styles.cardDateTimeWrapper}>
                    <MaterialCommunityIcons name="swap-horizontal" color="#166534" size={15} />
                    <Text style={[styles.cardTimeText, { color: "#166534" }]}>
                        {item.Time || 'Slot N/A'}
                    </Text>
                    <Text style={styles.cardDateText}>• {item.SwapDate}</Text>
                </View>

                <View style={[
                    styles.statusPill,
                    isAccepted ? styles.statusPillApproved : isRejected ? styles.statusPillRejected : styles.statusPillPending
                ]}>
                    <Text style={[
                        styles.statusPillText,
                        isAccepted ? styles.statusTextApproved : isRejected ? styles.statusTextRejected : styles.statusTextPending
                    ]}>
                        {item.Status}
                    </Text>
                </View>
            </View>

            <View style={styles.cardBody}>
                <Text style={styles.cardSubjectText} numberOfLines={1}>{item.Subject}</Text>
                <View style={styles.cardMetaRow}>
                    <View style={styles.secBadge}>
                        <Text style={styles.secBadgeText}>{item.Section}</Text>
                    </View>
                    <View style={styles.partnerBadge}>
                        <Text style={styles.partnerBadgeText}>
                            {isIncoming ? `From: ${item.RequesterName}` : `Sent to: ${item.TargetName || item.PartnerName}`}
                        </Text>
                    </View>
                    {item.Room && item.Room !== 'N/A' && (
                        <View style={styles.venueBadge}>
                            <Ionicons name="location-outline" color="#4b5563" size={11} />
                            <Text style={styles.venueText}>{item.Room}</Text>
                        </View>
                    )}
                </View>
            </View>

            {isIncoming && isPending && (
                <View style={styles.swapActionRow}>
                    <TouchableOpacity
                        style={styles.swapAcceptBtn}
                        onPress={() => onRespond(item.SwapId, 'Accepted')}
                        activeOpacity={0.8}
                    >
                        <Ionicons name="checkmark" size={14} color="#fff" />
                        <Text style={styles.swapBtnText}>Accept</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={styles.swapRejectBtn}
                        onPress={() => onRespond(item.SwapId, 'Rejected')}
                        activeOpacity={0.8}
                    >
                        <Ionicons name="close" size={14} color="#dc2626" />
                        <Text style={[styles.swapBtnText, { color: '#dc2626' }]}>Reject</Text>
                    </TouchableOpacity>
                </View>
            )}
        </View>
    );
};

// ── MAIN SCREEN COMPONENT ──
const TeacherScreen5_missedClasses = ({ route, navigation }) => {
    const routeUser = route.params?.user;
    const user = routeUser || getSessionUser() || { id: 1 };
    const teacherId = user?.id || user?.Tid || 1;

    // Tabs: 'missedAttendance' | 'reschedule' | 'swaps'
    const [activeTab, setActiveTab] = useState('missedAttendance');

    const [missedList, setMissedList] = useState([]);
    const [rescheduleList, setRescheduleList] = useState([]);
    const [swapList, setSwapList] = useState([]);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [notifCount, setNotifCount] = useState(0);
    const [dropdownVisible, setDropdownVisible] = useState(false);

    // Reschedule Modal States
    const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
    const [selectedClassForReschedule, setSelectedClassForReschedule] = useState(null);
    const [reschedDate, setReschedDate] = useState('');
    const [reschedTime, setReschedTime] = useState('');
    const [reschedVenue, setReschedVenue] = useState('');
    const [reschedReason, setReschedReason] = useState('');
    const [submittingReschedule, setSubmittingReschedule] = useState(false);

    useFocusEffect(
        useCallback(() => {
            fetchData();
        }, [teacherId])
    );

    const fetchData = async (isRefresh = false) => {
        try {
            if (isRefresh) setRefreshing(true);
            else setLoading(true);

            // Fetch Missed Classes, Reschedules, Swaps & Notif count in parallel
            const [missedRes, reschedRes, swapRes, notifRes] = await Promise.allSettled([
                fetchApi(`/api/teacher/${teacherId}/missed`),
                fetchApi(`/api/teacher/${teacherId}/reschedules`),
                fetchApi(`/api/teacher/${teacherId}/swap-requests`),
                fetchApi(`/api/teacher/${teacherId}/pending-count`),
            ]);

            setMissedList(missedRes.status === 'fulfilled' && Array.isArray(missedRes.value) ? missedRes.value : []);
            setRescheduleList(reschedRes.status === 'fulfilled' && Array.isArray(reschedRes.value) ? reschedRes.value : []);
            setSwapList(swapRes.status === 'fulfilled' && Array.isArray(swapRes.value) ? swapRes.value : []);
            setNotifCount(notifRes.status === 'fulfilled' && notifRes.value?.count ? notifRes.value.count : 0);
        } catch (error) {
            console.error("Failed to fetch missed classes data:", error);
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

    // 1. Missed Attendance List (Strictly missed attendance lectures)
    const missedAttendanceList = useMemo(() => {
        return missedList.filter(item => item.Type === 'MissedAttendance');
    }, [missedList]);

    // 2. Cancelled Classes (Waiting for reschedule or already requested)
    const cancelledClassesList = useMemo(() => {
        return missedList.filter(item => item.Type === 'Cancelled' || item.Status === 'Cancelled Class');
    }, [missedList]);

    // Open Reschedule Modal
    const handleOpenRescheduleModal = (item) => {
        setSelectedClassForReschedule(item);
        // Default target date to tomorrow
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const yyyy = tomorrow.getFullYear();
        const mm = String(tomorrow.getMonth() + 1).padStart(2, '0');
        const dd = String(tomorrow.getDate()).padStart(2, '0');
        setReschedDate(`${yyyy}-${mm}-${dd}`);
        setReschedTime(item.Time !== 'N/A' ? item.Time : '8:30 - 9:30');
        setReschedVenue(item.Room !== 'N/A' ? item.Room : 'Lt-6');
        setReschedReason('Making up cancelled class');
        setRescheduleModalOpen(true);
    };

    // Accept Admin's Proposed Slot
    const handleAcceptReschedule = async (item) => {
        Alert.alert(
            "Accept Rescheduled Slot",
            `Do you confirm the makeup slot for ${item.Subject} (${item.Section}) on ${item.RescheduledDate} at ${item.RescheduledTime} in venue ${item.RescheduledVenue}? Students and Admin will be notified.`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Yes, Confirm",
                    onPress: async () => {
                        try {
                            const { fetchApi } = require('../services/api');
                            await fetchApi('/api/teacher/reschedule/accept', {
                                method: 'POST',
                                body: JSON.stringify({
                                    RescheduleId: item.RescheduleId
                                })
                            });
                            Alert.alert("Success", "Reschedule confirmed! Students and Admin have been notified.");
                            fetchData(true);
                        } catch (error) {
                            Alert.alert("Error", "Failed to confirm reschedule.");
                        }
                    }
                }
            ]
        );
    };

    // Submit Reschedule Request
    const handleSubmitReschedule = async () => {
        if (!reschedDate.trim()) {
            Alert.alert("Missing Date", "Please enter or select a reschedule date (YYYY-MM-DD).");
            return;
        }
        if (!reschedTime.trim()) {
            Alert.alert("Missing Time", "Please specify the time slot.");
            return;
        }

        try {
            setSubmittingReschedule(true);
            const origDateStr = selectedClassForReschedule?.Date ? selectedClassForReschedule.Date.split('T')[0] : '';
            await fetchApi('/api/teacher/reschedule/request', {
                method: 'POST',
                body: JSON.stringify({
                    TeacherId: teacherId,
                    SecId: selectedClassForReschedule.SecId,
                    Subject: selectedClassForReschedule.Subject,
                    OriginalDate: origDateStr,
                    RescheduledDate: reschedDate,
                    TimeSlot: reschedTime,
                    Venue: reschedVenue || 'Room N/A',
                    Reason: reschedReason
                })
            });

            Alert.alert("Success", "Reschedule request submitted successfully! Admin has been notified for approval.");
            setRescheduleModalOpen(false);
            fetchData(true);
            setActiveTab('reschedule');
        } catch (error) {
            console.error("Reschedule request error:", error);
            Alert.alert("Error", error.message || "Failed to submit reschedule request.");
        } finally {
            setSubmittingReschedule(false);
        }
    };

    // Respond to Incoming Swap Request
    const handleRespondSwap = async (swapId, status) => {
        try {
            await fetchApi('/api/teacher/swap/respond', {
                method: 'POST',
                body: JSON.stringify({
                    SwapId: swapId,
                    Status: status
                })
            });
            Alert.alert("Success", `Swap request ${status.toLowerCase()} successfully.`);
            fetchData(true);
        } catch (error) {
            console.error("Swap respond error:", error);
            Alert.alert("Error", "Failed to update swap request.");
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#176734" />

            {/* Top Header */}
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
                {/* Screen Title Row */}
                <View style={styles.titleRow}>
                    <Text style={styles.sectionTitle}>Missed Classes</Text>
                </View>

                {/* Controls Row: Dropdown on Left, Bell & Logout on Right (Perfect Alignment) */}
                <View style={[styles.pillRow, { zIndex: 1000 }]}>
                    {/* Anchored Dropdown */}
                    <View style={styles.dropdownAnchorWrapper}>
                        <TouchableOpacity
                            style={[styles.dropdownBtn, { backgroundColor: '#dc2626' }]}
                            onPress={() => setDropdownVisible(prev => !prev)}
                            activeOpacity={0.8}
                        >
                            <MaterialCommunityIcons name="clipboard-text-outline" size={16} color="#fff" />
                            <Text style={styles.dropdownText}> Missed</Text>
                            <Icon name={dropdownVisible ? "keyboard-arrow-up" : "keyboard-arrow-down"} size={18} color="#fff" />
                        </TouchableOpacity>

                        {dropdownVisible && (
                            <View style={styles.anchoredDropdownCard}>
                                <TouchableOpacity
                                    style={styles.dropdownRowItem}
                                    onPress={() => handleMenuNavigate('Today')}
                                    activeOpacity={0.7}
                                >
                                    <MaterialCommunityIcons name="calendar-today" size={18} color="#4b5563" />
                                    <View style={{ flex: 1, marginLeft: 10 }}>
                                        <Text style={styles.dropdownRowItemText}>Today's Timetable</Text>
                                        <Text style={styles.dropdownRowItemSub}>Day View</Text>
                                    </View>
                                </TouchableOpacity>

                                <View style={styles.dropdownRowDivider} />

                                <TouchableOpacity
                                    style={styles.dropdownRowItem}
                                    onPress={() => handleMenuNavigate('Week')}
                                    activeOpacity={0.7}
                                >
                                    <MaterialCommunityIcons name="calendar-week" size={18} color="#176734" />
                                    <View style={{ flex: 1, marginLeft: 10 }}>
                                        <Text style={styles.dropdownRowItemText}>Weekly Timetable</Text>
                                        <Text style={styles.dropdownRowItemSub}>Full 7-Day View</Text>
                                    </View>
                                </TouchableOpacity>

                                <View style={styles.dropdownRowDivider} />

                                <TouchableOpacity
                                    style={[styles.dropdownRowItem, styles.dropdownRowItemActiveMissed]}
                                    onPress={() => setDropdownVisible(false)}
                                    activeOpacity={0.7}
                                >
                                    <MaterialCommunityIcons name="calendar-remove-outline" size={18} color="#dc2626" />
                                    <View style={{ flex: 1, marginLeft: 10 }}>
                                        <Text style={[styles.dropdownRowItemText, { color: '#dc2626', fontWeight: 'bold' }]}>Missed Classes</Text>
                                        <Text style={styles.dropdownRowItemSub}>Rescheduled / Missed</Text>
                                    </View>
                                    <MaterialCommunityIcons name="check" size={18} color="#dc2626" />
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>

                    {/* Right Action Icons: Notification Bell & Logout */}
                    <View style={styles.headerActionBtns}>
                        <TouchableOpacity
                            style={[styles.actionIconBtn, { backgroundColor: '#176734' }]}
                            onPress={() => navigation.navigate("NotificationScreen", { user })}
                        >
                            <MaterialCommunityIcons name="bell-outline" size={20} color="#fff" />
                            {notifCount > 0 && (
                                <View style={styles.badge}>
                                    <Text style={styles.badgeText}>{notifCount > 99 ? '99+' : notifCount}</Text>
                                </View>
                            )}
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[styles.actionIconBtn, { backgroundColor: '#dc2626' }]}
                            onPress={() => navigation.replace("Login")}
                        >
                            <MaterialCommunityIcons name="logout" size={18} color="#fff" />
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Dropdown Backdrop */}
                {dropdownVisible && (
                    <TouchableWithoutFeedback onPress={() => setDropdownVisible(false)}>
                        <View style={styles.dropdownBackdrop} />
                    </TouchableWithoutFeedback>
                )}

                {/* ── 3 CATEGORY TABS (Missed Attendance, Reschedule, Swaps) ── */}
                <View style={styles.tabBarContainer}>
                    <TouchableOpacity
                        style={[styles.tabBtn, activeTab === 'missedAttendance' && styles.tabBtnActive]}
                        onPress={() => setActiveTab('missedAttendance')}
                        activeOpacity={0.8}
                    >
                        <MaterialCommunityIcons
                            name="clock-alert-outline"
                            size={15}
                            color={activeTab === 'missedAttendance' ? '#d97706' : '#6b7280'}
                        />
                        <Text style={[styles.tabBtnText, activeTab === 'missedAttendance' && styles.tabBtnTextActiveMissed]}>
                            Missed Attendance
                        </Text>
                        <View style={[styles.tabCountPill, activeTab === 'missedAttendance' ? { backgroundColor: '#d97706' } : { backgroundColor: '#e5e7eb' }]}>
                            <Text style={[styles.tabCountText, activeTab === 'missedAttendance' ? { color: '#fff' } : { color: '#4b5563' }]}>
                                {missedAttendanceList.length}
                            </Text>
                        </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.tabBtn, activeTab === 'reschedule' && styles.tabBtnActive]}
                        onPress={() => setActiveTab('reschedule')}
                        activeOpacity={0.8}
                    >
                        <MaterialCommunityIcons
                            name="calendar-sync-outline"
                            size={15}
                            color={activeTab === 'reschedule' ? '#2563eb' : '#6b7280'}
                        />
                        <Text style={[styles.tabBtnText, activeTab === 'reschedule' && styles.tabBtnTextActiveResched]}>
                            Reschedule
                        </Text>
                        <View style={[styles.tabCountPill, activeTab === 'reschedule' ? { backgroundColor: '#2563eb' } : { backgroundColor: '#e5e7eb' }]}>
                            <Text style={[styles.tabCountText, activeTab === 'reschedule' ? { color: '#fff' } : { color: '#4b5563' }]}>
                                {cancelledClassesList.length + rescheduleList.length}
                            </Text>
                        </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.tabBtn, activeTab === 'swaps' && styles.tabBtnActive]}
                        onPress={() => setActiveTab('swaps')}
                        activeOpacity={0.8}
                    >
                        <MaterialCommunityIcons
                            name="swap-horizontal"
                            size={15}
                            color={activeTab === 'swaps' ? '#166534' : '#6b7280'}
                        />
                        <Text style={[styles.tabBtnText, activeTab === 'swaps' && styles.tabBtnTextActiveSwap]}>
                            Swaps
                        </Text>
                        <View style={[styles.tabCountPill, activeTab === 'swaps' ? { backgroundColor: '#166534' } : { backgroundColor: '#e5e7eb' }]}>
                            <Text style={[styles.tabCountText, activeTab === 'swaps' ? { color: '#fff' } : { color: '#4b5563' }]}>
                                {swapList.length}
                            </Text>
                        </View>
                    </TouchableOpacity>
                </View>

                {/* ── CARD LIST SCROLLVIEW ── */}
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ paddingBottom: 50, paddingTop: 4 }}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#176734']} />
                    }
                >
                    {loading ? (
                        <ActivityIndicator size="large" color="#176734" style={{ marginTop: 40 }} />
                    ) : activeTab === 'missedAttendance' ? (
                        /* TAB 1: ONLY MISSED ATTENDANCE LECTURES */
                        missedAttendanceList.length === 0 ? (
                            <View style={styles.emptyContainer}>
                                <MaterialCommunityIcons name="check-decagram" size={50} color="#166534" />
                                <Text style={styles.emptyTitle}>No Missed Attendance</Text>
                                <Text style={styles.emptySubtitle}>All past lectures have attendance recorded!</Text>
                            </View>
                        ) : (
                            missedAttendanceList.map((item, idx) => (
                                <MissedAttendanceCard
                                    key={`missed_att_${item.Id}_${item.Date}_${idx}`}
                                    item={item}
                                    onMarkAttendance={(cls) => navigation.navigate("TeacherScreen2_Attendance", {
                                        secId: cls.SecId,
                                        subject: cls.Subject,
                                        section: cls.Section,
                                        date: cls.Date ? cls.Date.split('T')[0] : '',
                                        timetableId: cls.Id,
                                        timeSlot: cls.Time,
                                        user
                                    })}
                                />
                            ))
                        )
                    ) : activeTab === 'reschedule' ? (
                        /* TAB 2: RESCHEDULE (Cancelled Classes + Submitted Reschedule Requests) */
                        (cancelledClassesList.length === 0 && rescheduleList.length === 0) ? (
                            <View style={styles.emptyContainer}>
                                <MaterialCommunityIcons name="calendar-sync-outline" size={50} color="#2563eb" />
                                <Text style={styles.emptyTitle}>No Classes to Reschedule</Text>
                                <Text style={styles.emptySubtitle}>No cancelled classes or reschedule requests found.</Text>
                            </View>
                        ) : (
                            <>
                                {/* Cancelled classes waiting for reschedule */}
                                {cancelledClassesList.length > 0 && (
                                    <View style={{ marginBottom: 10 }}>
                                        <Text style={styles.sectionDividerLabel}>
                                            Cancelled Classes ({cancelledClassesList.length})
                                        </Text>
                                        {cancelledClassesList.map((item, idx) => (
                                            <CancelledClassCard
                                                key={`cancelled_${item.Id}_${item.Date}_${idx}`}
                                                item={item}
                                                onOpenReschedule={handleOpenRescheduleModal}
                                                onAcceptReschedule={handleAcceptReschedule}
                                            />
                                        ))}
                                    </View>
                                )}

                                {/* Submitted Reschedule Requests */}
                                {rescheduleList.length > 0 && (
                                    <View>
                                        <Text style={styles.sectionDividerLabel}>
                                            Reschedule Requests ({rescheduleList.length})
                                        </Text>
                                        {rescheduleList.map((item, idx) => (
                                            <RescheduledCard
                                                key={`resched_${item.RescheduleId}_${idx}`}
                                                item={item}
                                            />
                                        ))}
                                    </View>
                                )}
                            </>
                        )
                    ) : (
                        /* TAB 3: ONLY SWAP CLASSES */
                        swapList.length === 0 ? (
                            <View style={styles.emptyContainer}>
                                <MaterialCommunityIcons name="swap-horizontal" size={50} color="#166534" />
                                <Text style={styles.emptyTitle}>No Swap Classes</Text>
                                <Text style={styles.emptySubtitle}>No class swap requests sent or received.</Text>
                            </View>
                        ) : (
                            swapList.map((item, idx) => (
                                <SwapCard
                                    key={`swap_${item.SwapId}_${idx}`}
                                    item={item}
                                    onRespond={handleRespondSwap}
                                />
                            ))
                        )
                    )}
                </ScrollView>
            </View>

            {/* ── RESCHEDULE CLASS MODAL ── */}
            <Modal visible={rescheduleModalOpen} transparent animationType="slide">
                <View style={styles.modalOverlay}>
                    <View style={styles.modalCard}>
                        {/* Modal Header */}
                        <View style={styles.modalHeaderRow}>
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                <View style={styles.modalIconBadge}>
                                    <MaterialCommunityIcons name="calendar-sync" size={20} color="#176734" />
                                </View>
                                <View style={{ marginLeft: 10 }}>
                                    <Text style={styles.modalTitle}>Reschedule Class</Text>
                                    <Text style={styles.modalSubtitle}>
                                        {selectedClassForReschedule?.Subject} · {selectedClassForReschedule?.Section}
                                    </Text>
                                </View>
                            </View>
                            <TouchableOpacity onPress={() => setRescheduleModalOpen(false)}>
                                <Icon name="close" size={22} color="#6b7280" />
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false}>
                            <View style={styles.modalNoticeBox}>
                                <Feather name="info" size={14} color="#1e40af" style={{ marginRight: 6 }} />
                                <Text style={styles.modalNoticeText}>
                                    Original: {selectedClassForReschedule?.Date ? selectedClassForReschedule.Date.split('T')[0] : 'N/A'} ({selectedClassForReschedule?.Time || 'Slot N/A'})
                                </Text>
                            </View>

                            <Text style={styles.inputLabel}>📅 Target Reschedule Date (YYYY-MM-DD)</Text>
                            <TextInput
                                style={styles.textInput}
                                value={reschedDate}
                                onChangeText={setReschedDate}
                                placeholder="YYYY-MM-DD (e.g. 2026-11-20)"
                            />

                            <Text style={styles.inputLabel}>⏰ Time Slot</Text>
                            <TextInput
                                style={styles.textInput}
                                value={reschedTime}
                                onChangeText={setReschedTime}
                                placeholder="e.g. 8:30 - 9:30 or 11:30 - 12:30"
                            />

                            <View style={styles.chipRow}>
                                {['8:30 - 9:30', '11:30 - 12:30', '2:00 - 3:00', '3:00 - 4:00'].map((slot, i) => (
                                    <TouchableOpacity
                                        key={i}
                                        style={[styles.slotChip, reschedTime === slot && styles.slotChipActive]}
                                        onPress={() => setReschedTime(slot)}
                                    >
                                        <Text style={[styles.slotChipText, reschedTime === slot && styles.slotChipTextActive]}>
                                            {slot}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>

                            <Text style={styles.inputLabel}>📍 Room / Venue</Text>
                            <TextInput
                                style={styles.textInput}
                                value={reschedVenue}
                                onChangeText={setReschedVenue}
                                placeholder="e.g. Lt-6, Lt-9, Lab-5"
                            />

                            <Text style={styles.inputLabel}>📝 Reason / Note (Optional)</Text>
                            <TextInput
                                style={[styles.textInput, { height: 60, textAlignVertical: 'top' }]}
                                value={reschedReason}
                                onChangeText={setReschedReason}
                                placeholder="e.g. Makeup lecture for cancelled class"
                                multiline
                            />

                            <TouchableOpacity
                                style={[styles.submitReschedBtn, submittingReschedule && { opacity: 0.7 }]}
                                onPress={handleSubmitReschedule}
                                disabled={submittingReschedule}
                                activeOpacity={0.8}
                            >
                                {submittingReschedule ? (
                                    <ActivityIndicator color="#fff" size="small" />
                                ) : (
                                    <>
                                        <Feather name="send" size={16} color="#fff" style={{ marginRight: 8 }} />
                                        <Text style={styles.submitReschedBtnText}>Submit to Admin for Approval</Text>
                                    </>
                                )}
                            </TouchableOpacity>
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#176734' },
    header: { paddingHorizontal: 16, paddingTop: 45, paddingBottom: 12, flexDirection: 'row', alignItems: 'center' },
    logoWrapper: { flexDirection: 'row', alignItems: 'center', flex: 1 },
    logo: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', marginRight: 10 },
    headerTextContainer: { flex: 1 },
    instituteName: { fontSize: 13, fontWeight: 'bold', color: '#fff' },
    portalName: { fontSize: 11, color: '#d4f0dc' },

    contentCard: {
        flex: 1,
        backgroundColor: '#f8fafc',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        paddingHorizontal: 14,
        paddingTop: 16
    },

    titleRow: {
        marginBottom: 8
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#176734'
    },

    // PillRow for perfect alignment
    pillRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12
    },
    dropdownBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: 20,
        gap: 5
    },
    dropdownText: {
        color: '#fff',
        fontWeight: 'bold',
        fontSize: 13
    },

    headerActionBtns: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8
    },
    actionIconBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center'
    },
    badge: {
        position: 'absolute',
        top: -4,
        right: -4,
        backgroundColor: '#dc2626',
        borderRadius: 9,
        minWidth: 18,
        height: 18,
        paddingHorizontal: 3,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1.5,
        borderColor: '#fff',
        zIndex: 99
    },
    badgeText: {
        color: '#fff',
        fontSize: 10,
        fontWeight: 'bold'
    },

    // ── 3 Tabs (Missed Attendance, Reschedule, Swaps) ──
    tabBarContainer: {
        flexDirection: 'row',
        backgroundColor: '#e2e8f0',
        borderRadius: 12,
        padding: 3,
        marginBottom: 12
    },
    tabBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 7,
        borderRadius: 9,
        gap: 4
    },
    tabBtnActive: {
        backgroundColor: '#ffffff',
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
    },
    tabBtnText: {
        fontSize: 11,
        fontWeight: '600',
        color: '#6b7280'
    },
    tabBtnTextActiveMissed: { color: '#b45309', fontWeight: 'bold' },
    tabBtnTextActiveResched: { color: '#2563eb', fontWeight: 'bold' },
    tabBtnTextActiveSwap: { color: '#166534', fontWeight: 'bold' },

    tabCountPill: {
        paddingHorizontal: 5,
        paddingVertical: 1,
        borderRadius: 8,
        marginLeft: 1
    },
    tabCountText: {
        fontSize: 9.5,
        fontWeight: 'bold'
    },

    sectionDividerLabel: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#64748b',
        marginBottom: 6,
        marginTop: 4,
        textTransform: 'uppercase',
        letterSpacing: 0.5
    },

    // ── Compact Card Styles ──
    compactCard: {
        backgroundColor: '#ffffff',
        borderRadius: 10,
        padding: 10,
        marginBottom: 8,
        borderWidth: 1,
        borderColor: '#e2e8f0',
        elevation: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
    },
    cancelledCardBorder: {
        borderLeftColor: '#dc2626',
        borderLeftWidth: 3.5
    },
    missedCardBorder: {
        borderLeftColor: '#f59e0b',
        borderLeftWidth: 3.5
    },

    cardHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 4
    },
    cardDateTimeWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5
    },
    cardTimeText: {
        fontSize: 12,
        fontWeight: 'bold'
    },
    cardDateText: {
        fontSize: 11,
        color: '#64748b'
    },

    badgeCancelled: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fef2f2',
        borderWidth: 1,
        borderColor: '#fca5a5',
        paddingHorizontal: 7,
        paddingVertical: 2,
        borderRadius: 6
    },
    dotCancelled: {
        width: 5,
        height: 5,
        borderRadius: 2.5,
        backgroundColor: '#dc2626',
        marginRight: 4
    },
    badgeCancelledText: {
        fontSize: 10,
        fontWeight: 'bold',
        color: '#dc2626'
    },

    badgeMissedAtt: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fffbeb',
        borderWidth: 1,
        borderColor: '#fcd34d',
        paddingHorizontal: 7,
        paddingVertical: 2,
        borderRadius: 6
    },
    dotMissedAtt: {
        width: 5,
        height: 5,
        borderRadius: 2.5,
        backgroundColor: '#d97706',
        marginRight: 4
    },
    badgeMissedAttText: {
        fontSize: 10,
        fontWeight: 'bold',
        color: '#b45309'
    },

    cardBody: {
        marginBottom: 5
    },
    cardSubjectText: {
        fontSize: 13.5,
        fontWeight: 'bold',
        color: '#0f172a',
        marginBottom: 3
    },
    cardMetaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 6
    },
    secBadge: {
        backgroundColor: '#f1f5f9',
        paddingHorizontal: 6,
        paddingVertical: 1.5,
        borderRadius: 4
    },
    secBadgeText: {
        fontSize: 10,
        fontWeight: '600',
        color: '#334155'
    },
    venueBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2
    },
    venueText: {
        fontSize: 11,
        color: '#475569'
    },
    urgentBadge: {
        backgroundColor: '#fef3c7',
        paddingHorizontal: 5,
        paddingVertical: 1,
        borderRadius: 4
    },
    urgentText: {
        fontSize: 9.5,
        fontWeight: 'bold',
        color: '#b45309'
    },
    lockedBadge: {
        backgroundColor: '#fee2e2',
        paddingHorizontal: 5,
        paddingVertical: 1,
        borderRadius: 4
    },
    lockedText: {
        fontSize: 9.5,
        fontWeight: 'bold',
        color: '#dc2626'
    },

    originalDateNote: {
        fontSize: 10,
        color: '#94a3b8',
        marginLeft: 4
    },
    reschedReasonText: {
        fontSize: 10,
        color: '#64748b',
        fontStyle: 'italic',
        marginTop: 2
    },

    cardActionRow: {
        marginTop: 4,
        flexDirection: 'row',
        justifyContent: 'flex-end'
    },
    rescheduleBtn: {
        backgroundColor: '#166534',
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 6,
        gap: 4
    },
    rescheduleBtnText: {
        color: '#ffffff',
        fontSize: 11,
        fontWeight: 'bold'
    },
    reschedPendingBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#eff6ff',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
        gap: 4,
        borderWidth: 1,
        borderColor: '#bfdbfe'
    },
    reschedPendingText: {
        color: '#1d4ed8',
        fontSize: 10.5,
        fontWeight: '600'
    },

    slotTypeBadge: {
        paddingHorizontal: 6,
        paddingVertical: 1.5,
        borderRadius: 4,
        borderWidth: 1
    },
    slotTypeLab: {
        backgroundColor: '#f3e8ff',
        borderColor: '#d8b4fe'
    },
    slotTypeLT: {
        backgroundColor: '#e0f2fe',
        borderColor: '#bae6fd'
    },
    slotTypeText: {
        fontSize: 9.5,
        fontWeight: 'bold'
    },
    slotTypeTextLab: {
        color: '#7e22ce'
    },
    slotTypeTextLT: {
        color: '#0369a1'
    },

    reasonBox: {
        backgroundColor: '#fef2f2',
        borderRadius: 6,
        paddingHorizontal: 8,
        paddingVertical: 4,
        marginTop: 4,
        borderLeftWidth: 2.5,
        borderLeftColor: '#ef4444'
    },
    reasonText: {
        fontSize: 11,
        color: '#991b1b'
    },

    proposedSlotBox: {
        backgroundColor: '#ecfdf5',
        borderRadius: 6,
        padding: 8,
        marginTop: 6,
        borderWidth: 1,
        borderColor: '#a7f3d0'
    },
    proposedSlotTitle: {
        fontSize: 11,
        fontWeight: 'bold',
        color: '#065f46',
        marginLeft: 4
    },
    proposedSlotDetails: {
        fontSize: 11.5,
        fontWeight: '600',
        color: '#047857'
    },
    proposedAdminNote: {
        fontSize: 10.5,
        color: '#059669',
        fontStyle: 'italic',
        marginTop: 2
    },

    confirmedSlotBox: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#f0fdf4',
        borderRadius: 6,
        padding: 6,
        marginTop: 4,
        borderWidth: 1,
        borderColor: '#bbf7d0',
        gap: 4
    },
    confirmedSlotText: {
        fontSize: 11,
        fontWeight: '600',
        color: '#15803d'
    },
    confirmedBadge: {
        backgroundColor: '#dcfce7',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: '#86efac'
    },
    confirmedBadgeText: {
        fontSize: 11,
        fontWeight: 'bold',
        color: '#15803d'
    },

    acceptReschedBtn: {
        backgroundColor: '#16a34a',
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: 6,
        gap: 5
    },
    acceptReschedBtnText: {
        color: '#ffffff',
        fontSize: 11.5,
        fontWeight: 'bold'
    },

    smallRescheduleBtn: {
        backgroundColor: '#166534',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 5
    },
    smallRescheduleBtnText: {
        color: '#fff',
        fontSize: 10.5,
        fontWeight: 'bold'
    },

    markCompactBtn: {
        backgroundColor: '#166534',
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 6,
        gap: 4
    },
    markCompactBtnText: {
        color: '#ffffff',
        fontSize: 11,
        fontWeight: 'bold'
    },

    // ── Rescheduled & Swap Status Pills ──
    statusPill: {
        paddingHorizontal: 7,
        paddingVertical: 2,
        borderRadius: 5
    },
    statusPillPending: { backgroundColor: '#fff7ed', borderWidth: 1, borderColor: '#fed7aa' },
    statusPillApproved: { backgroundColor: '#f0fdf4', borderWidth: 1, borderColor: '#bbf7d0' },
    statusPillRejected: { backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fecaca' },
    statusPillText: { fontSize: 10, fontWeight: 'bold' },
    statusTextPending: { color: '#c2410c' },
    statusTextApproved: { color: '#15803d' },
    statusTextRejected: { color: '#dc2626' },

    partnerBadge: {
        backgroundColor: '#f0fdf4',
        paddingHorizontal: 6,
        paddingVertical: 1.5,
        borderRadius: 4
    },
    partnerBadgeText: {
        fontSize: 10,
        fontWeight: '600',
        color: '#166534'
    },

    swapActionRow: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 6,
        justifyContent: 'flex-end'
    },
    swapAcceptBtn: {
        backgroundColor: '#166534',
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 6,
        gap: 4
    },
    swapRejectBtn: {
        backgroundColor: '#fee2e2',
        borderWidth: 1,
        borderColor: '#fca5a5',
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 6,
        gap: 4
    },
    swapBtnText: {
        color: '#fff',
        fontSize: 11,
        fontWeight: 'bold'
    },

    emptyContainer: { alignItems: 'center', marginTop: 40, paddingHorizontal: 20 },
    emptyTitle: { color: '#0f172a', marginTop: 12, fontSize: 15, fontWeight: 'bold' },
    emptySubtitle: { color: '#64748b', marginTop: 4, fontSize: 12, textAlign: 'center' },

    // ── Dropdown Styles ──
    dropdownAnchorWrapper: { position: 'relative', zIndex: 1000 },
    dropdownBackdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 990 },
    anchoredDropdownCard: {
        position: 'absolute',
        top: 38,
        left: 0,
        width: 210,
        backgroundColor: '#ffffff',
        borderRadius: 12,
        paddingVertical: 4,
        borderWidth: 1,
        borderColor: '#e5e7eb',
        elevation: 25,
        zIndex: 1001,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
    },
    dropdownRowItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 6 },
    dropdownRowItemActiveMissed: { backgroundColor: '#fef2f2' },
    dropdownRowItemText: { fontSize: 13, fontWeight: '600', color: '#374151' },
    dropdownRowItemSub: { fontSize: 9.5, color: '#9ca3af', marginTop: 1 },
    dropdownRowDivider: { height: 1, backgroundColor: '#f3f4f6', marginHorizontal: 8 },

    // ── Reschedule Modal Styles ──
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center', padding: 16 },
    modalCard: { backgroundColor: '#ffffff', borderRadius: 16, width: '100%', maxWidth: 420, maxHeight: '85%', padding: 18 },
    modalHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    modalIconBadge: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#e6f4ea', justifyContent: 'center', alignItems: 'center' },
    modalTitle: { fontSize: 16, fontWeight: 'bold', color: '#176734' },
    modalSubtitle: { fontSize: 12, color: '#64748b' },

    modalNoticeBox: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#eff6ff',
        borderRadius: 8,
        padding: 8,
        marginBottom: 12
    },
    modalNoticeText: { fontSize: 11, color: '#1e40af', fontWeight: '500' },

    inputLabel: { fontSize: 11.5, fontWeight: 'bold', color: '#334155', marginTop: 8, marginBottom: 4 },
    textInput: {
        borderWidth: 1,
        borderColor: '#cbd5e1',
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 7,
        fontSize: 12.5,
        color: '#0f172a',
        backgroundColor: '#f8fafc'
    },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 5 },
    slotChip: {
        backgroundColor: '#f1f5f9',
        borderWidth: 1,
        borderColor: '#cbd5e1',
        borderRadius: 6,
        paddingHorizontal: 8,
        paddingVertical: 3
    },
    slotChipActive: {
        backgroundColor: '#e6f4ea',
        borderColor: '#166534'
    },
    slotChipText: { fontSize: 10, color: '#475569' },
    slotChipTextActive: { color: '#166534', fontWeight: 'bold' },

    submitReschedBtn: {
        backgroundColor: '#166534',
        borderRadius: 10,
        paddingVertical: 11,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 18,
        marginBottom: 8
    },
    submitReschedBtnText: { color: '#ffffff', fontSize: 13, fontWeight: 'bold' }
});

export default TeacherScreen5_missedClasses;
