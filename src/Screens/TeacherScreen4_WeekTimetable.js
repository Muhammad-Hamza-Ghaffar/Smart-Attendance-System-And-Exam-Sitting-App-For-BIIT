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
    TouchableWithoutFeedback,
    TextInput,
} from "react-native";
import Icon from 'react-native-vector-icons/MaterialIcons';
import Feather from 'react-native-vector-icons/Feather';
import Ionicons from 'react-native-vector-icons/Ionicons';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { getSessionUser, sortTimetableByTime, getTodayDateString } from '../services/api';
import {
    getSlotCategory,
    canSwapSlot,
    isValidSwapPair,
    filterEligibleSwapSlots,
    filterTeacherTimetable,
} from '../utils/timetableRules';

const DEFAULT_SAMPLE_TEACHERS = [
    { TeacherId: 101, TeacherName: "Dr. Ali Hassan", Initials: "AH", Subject: "Algorithms", Section: "BSCS-6A", Time: "8:00 - 9:30", Room: "LT-2", SecId: 10 },
    { TeacherId: 102, TeacherName: "Ms. Fatima Khan", Initials: "FK", Subject: "HCI", Section: "BSCS-3B", Time: "9:30 - 11:00", Room: "LT-5", SecId: 11 },
    { TeacherId: 103, TeacherName: "Dr. Bilal Mirza", Initials: "BM", Subject: "Machine Learning", Section: "BSCS-8A", Time: "11:00 - 12:30", Room: "LT-3", SecId: 12 },
    { TeacherId: 104, TeacherName: "Ms. Sana Malik", Initials: "SM", Subject: "AI Fundamentals", Section: "BSCS-6B", Time: "2:00 - 3:30", Room: "LT-4", SecId: 13 },
];

const generateSwapDateOptions = (slots) => {
    if (!Array.isArray(slots) || slots.length === 0) return [];

    const dayMap = {
        sunday: 0, sun: 0,
        monday: 1, mon: 1,
        tuesday: 2, tue: 2,
        wednesday: 3, wed: 3,
        thursday: 4, thu: 4,
        friday: 5, fri: 5,
        saturday: 6, sat: 6
    };

    const targetDayIndices = new Set();
    slots.forEach((s) => {
        let dStr = (s.Day || "").trim().toLowerCase();
        if (!dStr && s.Time) {
            const match = s.Time.match(/\((Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\)/i);
            if (match) dStr = match[1].toLowerCase();
        }
        if (dStr && dayMap[dStr] !== undefined) {
            targetDayIndices.add(dayMap[dStr]);
        }
    });

    if (targetDayIndices.size === 0) return [];

    const fullDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    const dates = [];
    const today = new Date();

    // Look ahead across the next 21 days (3 weeks)
    for (let i = 0; i < 21; i++) {
        const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i, 12, 0, 0);
        const dayIdx = d.getDay();
        if (targetDayIndices.has(dayIdx)) {
            const fullDayName = fullDays[dayIdx];
            const monthName = months[d.getMonth()];
            const dateNum = d.getDate();
            const yyyy = d.getFullYear();
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(dateNum).padStart(2, '0');
            const val = `${yyyy}-${mm}-${dd}`;

            const isToday = i === 0;
            const isTomorrow = i === 1;
            const prefix = isToday ? 'Today, ' : isTomorrow ? 'Tomorrow, ' : '';

            const slotsCount = slots.filter((s) => {
                const sDay = (s.Day || "").trim().toLowerCase();
                return sDay === fullDayName.toLowerCase();
            }).length;

            const slotCountSuffix = slotsCount > 0 ? ` (${slotsCount} ${slotsCount === 1 ? 'slot' : 'slots'})` : '';

            dates.push({
                label: `${prefix}${monthName} ${dateNum} (${fullDayName})${slotCountSuffix}`,
                displayLabel: `${prefix}${monthName} ${dateNum} (${fullDayName})`,
                value: val,
                day: fullDayName,
                rawDate: d,
            });
        }
    }
    return dates;
};

const getRecentDateForWeekday = (targetDay) => {
    if (!targetDay) return getTodayDateString();
    const daysMap = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };
    const targetDow = daysMap[targetDay.trim().toLowerCase()];
    if (targetDow === undefined) return getTodayDateString();

    const today = new Date();
    const todayDow = today.getDay();

    const diffDays = (todayDow - targetDow + 7) % 7;
    const targetDate = new Date();
    targetDate.setDate(today.getDate() - diffDays);
    return getTodayDateString(targetDate);
};

const TimetableCard = ({ item, dayName, onMark, onView, onSwap, onCancel }) => {
    const slotCategory = getSlotCategory(item);
    const isLab = slotCategory === 'lab';
    const isOnline = slotCategory === 'online';
    const isCombine = item.IsCombineTeachers || (item.TeacherName && (item.TeacherName.includes("&") || item.TeacherName.includes(",")));

    return (
        <View style={styles.card}>
            <View style={styles.timeRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Feather name="clock" color="#176734" size={15} />
                    <Text style={styles.timeText}>{item.Time}</Text>
                </View>
                <View style={styles.locationBadge}>
                    <Ionicons name="location-sharp" color="#176734" size={14} />
                    <Text style={styles.locationTextBold}>{item.Room || "Room N/A"}</Text>
                </View>
            </View>
            <Text style={styles.subjectText}>{item.Subject}</Text>

            <View style={styles.sectionBadgeRow}>
                <Text style={styles.sectionText}>{item.Section}</Text>
                {isOnline ? (
                    <View style={styles.onlineBadge}>
                        <Ionicons name="laptop-outline" size={11} color="#1d4ed8" style={{ marginRight: 3 }} />
                        <Text style={styles.onlineBadgeText}>Online</Text>
                    </View>
                ) : isCombine ? (
                    <View style={styles.combineBadge}>
                        <Ionicons name="people" size={12} color="#047857" style={{ marginRight: 4 }} />
                        <Text style={styles.combineBadgeText}>
                            Combine {isLab ? "Lab" : "Class"}
                        </Text>
                    </View>
                ) : isLab ? (
                    <View style={styles.singleBadge}>
                        <Ionicons name="person-outline" size={11} color="#6b7280" style={{ marginRight: 3 }} />
                        <Text style={styles.singleBadgeText}>Solo Lab</Text>
                    </View>
                ) : null}
            </View>

            {/* Combined Co-Teacher Details */}
            {isCombine && (
                <View style={styles.coTeacherBanner}>
                    <Ionicons name="person-circle-outline" size={15} color="#047857" style={{ marginRight: 6 }} />
                    <Text style={styles.coTeacherBannerText} numberOfLines={1}>
                        <Text style={{ fontWeight: "bold", color: "#065f46" }}>
                            {item.MyRole === "Senior Teacher"
                                ? (item.AssistantTeacher || item.CoTeacherName || "Junior Lecturer")
                                : (item.MainTeacher || item.CoTeacherName || "Senior Teacher")}
                        </Text>
                        <Text style={{ color: "#047857" }}>
                            {item.MyRole === "Senior Teacher" ? " (Junior Lecturer)" : " (Senior Teacher)"}
                        </Text>
                    </Text>
                </View>
            )}
            
            {/* Action Row: View | Swap | Cancel */}
            <View style={styles.actionRow}>
                <TouchableOpacity 
                    style={styles.viewBtn} 
                    activeOpacity={0.7}
                    onPress={() => onView(item, dayName)}
                >
                    <Feather name="eye" color="#176734" size={15} />
                    <Text style={styles.viewBtnText}>View</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                    style={[styles.swapBtn, isOnline && styles.swapBtnDisabled]} 
                    activeOpacity={isOnline ? 1 : 0.8}
                    disabled={isOnline}
                    onPress={() => onSwap(item, dayName)}
                >
                    <MaterialCommunityIcons name="swap-horizontal" color="#fff" size={16} />
                    <Text style={styles.swapBtnText}>Swap</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                    style={styles.cancelBtn} 
                    activeOpacity={0.8}
                    onPress={() => onCancel(item)}
                >
                    <Icon name="close" color="#fff" size={15} />
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};

const TeacherScreen4_WeekTimetable = ({ route, navigation }) => {
    const routeUser = route.params?.user;
    const user = routeUser || getSessionUser() || { id: 1 };
    const activeTeacherId = user.id || user.Tid || 1;

    const [fullTimetable, setFullTimetable] = useState([]);
    const [loading, setLoading] = useState(true);
    const [notifCount, setNotifCount] = useState(0);
    const [dropdownVisible, setDropdownVisible] = useState(false);

    // Swap Modal States
    const [swapModalOpen, setSwapModalOpen] = useState(false);
    const [selectedSwapItem, setSelectedSwapItem] = useState(null);
    const [allEligibleSlots, setAllEligibleSlots] = useState([]);
    const [dateOptions, setDateOptions] = useState([]);
    const [selectedSwapDate, setSelectedSwapDate] = useState(null);
    const [swapDatePickerOpen, setSwapDatePickerOpen] = useState(false);
    const [eligibleTeachers, setEligibleTeachers] = useState([]);
    const [selectedTeacher, setSelectedTeacher] = useState(null);
    const [loadingTeachers, setLoadingTeachers] = useState(false);
    const [submittingSwap, setSubmittingSwap] = useState(false);

    // Cancel Class Modal States
    const [cancelModalVisible, setCancelModalVisible] = useState(false);
    const [cancellingClassItem, setCancellingClassItem] = useState(null);
    const [cancelReason, setCancelReason] = useState('');
    const [isSubmittingCancel, setIsSubmittingCancel] = useState(false);

    useFocusEffect(
        useCallback(() => {
            fetchData();
        }, [activeTeacherId])
    );

    const fetchData = async () => {
        try {
            setLoading(true);
            const { fetchApi } = require('../services/api');
            
            const teacherId = user.id || user.Tid || activeTeacherId || 1;
            const rawData = await fetchApi(`/api/teacher/${teacherId}/timetable`);
            const data = filterTeacherTimetable(Array.isArray(rawData) ? rawData : [], user, teacherId);
            const daysOrder = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
            const grouped = {};
            data.forEach(item => {
                const day = item.Day?.trim();
                if (!grouped[day]) grouped[day] = [];
                grouped[day].push(item);
            });
            const orderedGrouped = daysOrder
                .filter(day => grouped[day])
                .map(day => ({ day, classes: sortTimetableByTime(grouped[day]) }));
            setFullTimetable(orderedGrouped);

            // Fetch notification count
            const countRes = await fetchApi(`/api/teacher/${teacherId}/pending-count`);
            setNotifCount(countRes?.count || 0);
        } catch (error) {
            console.error("Failed to fetch teacher week timetable:", error);
        } finally {
            setLoading(false);
        }
    };

    // ── Navigate to Mark Attendance directly for this week's slot ──
    const handleMarkPress = (item, dayName) => {
        const targetDay = dayName || item.Day;
        const targetDate = getRecentDateForWeekday(targetDay);
        navigation.navigate("TeacherScreen2_Attendance", {
            secId: item.SecIds || item.SecId,
            subject: item.Subject,
            section: item.Section,
            dayName: targetDay,
            date: targetDate,
            timetableId: item.Id,
            timeSlot: item.Time,
            slotLabel: item.SlotLabel,
            slotType: item.SlotType,
            user,
            coTeacherName: item.CoTeacherName,
            isCombineTeachers: item.IsCombineTeachers,
            myRole: item.MyRole,
            seniorTeacher: item.SeniorTeacher,
            juniorTeacher: item.JuniorTeacher,
        });
    };

    // ── Directly navigate to Attendance on View click (No popup menu) ──
    const handleViewPress = (item, dayName) => {
        navigation.navigate("TeacherScreen3_ViewAttendance", {
            secId: item.SecIds || item.SecId,
            subject: item.Subject,
            section: item.Section,
            dayName: dayName,
            timetableId: item.Id,
            timeSlot: item.Time,
            slotLabel: item.SlotLabel,
            slotType: item.SlotType,
            user,
            coTeacherName: item.CoTeacherName,
            isCombineTeachers: item.IsCombineTeachers,
            myRole: item.MyRole,
            seniorTeacher: item.SeniorTeacher,
            juniorTeacher: item.JuniorTeacher,
        });
    };

    // ── Open Swap Modal ──
    const handleOpenSwapModal = async (item, dayName) => {
        if (!canSwapSlot(item)) {
            Alert.alert("Swap Not Allowed", "Online classes cannot be swapped.");
            return;
        }

        setSelectedSwapItem(item);
        setSelectedTeacher(null);
        setSwapDatePickerOpen(false);
        setSwapModalOpen(true);
        setLoadingTeachers(true);
        setAllEligibleSlots([]);
        setDateOptions([]);
        setSelectedSwapDate(null);
        setEligibleTeachers([]);

        try {
            const { fetchApi } = require('../services/api');
            const rawData = await fetchApi(`/api/teacher/swap/eligible-teachers?secId=${item.SecId}&requesterId=${activeTeacherId}&timetableId=${item.Id || 0}`);
            const rawSlots = filterEligibleSwapSlots(item, Array.isArray(rawData) ? rawData : []);
            const slots = rawSlots.map((s, idx) => ({
                ...s,
                slotKey: `swap_slot_${s.TimetableId || 0}_${s.TeacherId || 0}_${idx}`
            }));
            setAllEligibleSlots(slots);

            const generatedDates = generateSwapDateOptions(slots);
            setDateOptions(generatedDates);

            if (generatedDates.length > 0) {
                const firstDate = generatedDates[0];
                setSelectedSwapDate(firstDate);
                const filtered = slots.filter(s => (s.Day || '').trim().toLowerCase() === firstDate.day.toLowerCase());
                setEligibleTeachers(filtered);
            } else {
                setSelectedSwapDate(null);
                setEligibleTeachers([]);
            }
        } catch (error) {
            console.log("Error fetching eligible teachers:", error);
            setAllEligibleSlots([]);
            setDateOptions([]);
            setEligibleTeachers([]);
        } finally {
            setLoadingTeachers(false);
        }
    };

    const handleSelectSwapDate = (dateObj) => {
        setSelectedSwapDate(dateObj);
        setSwapDatePickerOpen(false);
        setSelectedTeacher(null);
        if (dateObj && dateObj.day) {
            const filtered = allEligibleSlots.filter(s => (s.Day || '').trim().toLowerCase() === dateObj.day.toLowerCase());
            setEligibleTeachers(filtered);
        } else {
            setEligibleTeachers(allEligibleSlots);
        }
    };

    const handleSendSwapRequest = async () => {
        if (!selectedTeacher || !selectedSwapItem || !selectedSwapDate) return;
        if (!isValidSwapPair(selectedSwapItem, selectedTeacher)) {
            Alert.alert(
                "Invalid Swap",
                "Lab classes can only be swapped with Lab classes, LT classes can only be swapped with LT classes, and Online classes cannot be swapped."
            );
            return;
        }

        try {
            setSubmittingSwap(true);
            const { fetchApi } = require('../services/api');
            await fetchApi('/api/teacher/swap/request', {
                method: 'POST',
                body: JSON.stringify({
                    RequesterTid: activeTeacherId,
                    TargetTid: selectedTeacher.TeacherId,
                    SecId: selectedSwapItem.SecId,
                    TargetSecId: selectedTeacher.SecId,
                    TimetableId: selectedSwapItem.Id,
                    TargetTimetableId: selectedTeacher.TimetableId,
                    SwapDate: selectedSwapDate.value
                })
            });

            Alert.alert(
                "✅ Swap Request Sent",
                `Your request to swap ${selectedSwapItem.Subject} class with ${selectedTeacher.TeacherName} on ${selectedSwapDate.displayLabel || selectedSwapDate.label} has been sent successfully.`
            );
            setSwapModalOpen(false);
        } catch (error) {
            Alert.alert("Error", error.message || "Failed to send swap request.");
        } finally {
            setSubmittingSwap(false);
        }
    };

    // ── Cancel Class ──
    const handleCancelClass = (item) => {
        setCancellingClassItem(item);
        setCancelReason('');
        setCancelModalVisible(true);
    };

    const submitCancelClass = async () => {
        if (!cancelReason.trim()) {
            Alert.alert("Reason Required", "Please provide a reason for cancelling this class.");
            return;
        }
        try {
            setIsSubmittingCancel(true);
            const { fetchApi } = require('../services/api');
            await fetchApi('/api/class/cancel', {
                method: 'POST',
                body: JSON.stringify({
                    SecId: cancellingClassItem.SecId,
                    Subject: cancellingClassItem.Subject,
                    TeacherId: user.id || user.Tid || activeTeacherId,
                    Date: new Date().toISOString(),
                    Reason: cancelReason.trim()
                })
            });
            setCancelModalVisible(false);
            Alert.alert(
                "Class Cancelled",
                "Class cancelled successfully. Students and Admin have been notified with the reason, and the class is moved to Reschedule classes."
            );
            fetchData();
        } catch (error) {
            Alert.alert("Error", "Failed to cancel class.");
        } finally {
            setIsSubmittingCancel(false);
        }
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
                        {/* Proper Anchored Dropdown (No popup modal) */}
                        <View style={styles.dropdownAnchorWrapper}>
                            <TouchableOpacity 
                                style={[styles.dropdownBtn, dropdownVisible && { backgroundColor: '#0f4623' }]} 
                                onPress={() => setDropdownVisible(prev => !prev)}
                                activeOpacity={0.8}
                            >
                                <Feather name="calendar" size={16} color="#fff" />
                                <Text style={styles.dropdownText}> Week</Text>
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
                                        style={[styles.dropdownRowItem, styles.dropdownRowItemActive]} 
                                        onPress={() => handleMenuNavigate('Week')}
                                        activeOpacity={0.7}
                                    >
                                        <MaterialCommunityIcons name="calendar-week" size={18} color="#176734" />
                                        <View style={{ flex: 1, marginLeft: 10 }}>
                                            <Text style={[styles.dropdownRowItemText, styles.dropdownRowItemTextActive]}>Weekly Timetable</Text>
                                            <Text style={styles.dropdownRowItemSub}>Full 7-Day View</Text>
                                        </View>
                                        <MaterialCommunityIcons name="check" size={18} color="#176734" />
                                    </TouchableOpacity>

                                    <View style={styles.dropdownRowDivider} />

                                    <TouchableOpacity 
                                        style={styles.dropdownRowItem} 
                                        onPress={() => handleMenuNavigate('Missed')}
                                        activeOpacity={0.7}
                                    >
                                        <MaterialCommunityIcons name="calendar-remove-outline" size={18} color="#d97706" />
                                        <View style={{ flex: 1, marginLeft: 10 }}>
                                            <Text style={[styles.dropdownRowItemText, { color: '#d97706', fontWeight: 'bold' }]}>Missed Classes</Text>
                                            <Text style={styles.dropdownRowItemSub}>Rescheduled / Missed</Text>
                                        </View>
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>

                        <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate("NotificationScreen", { user })}>
                            <MaterialCommunityIcons name="bell-outline" size={22} color="#fff" />
                            {notifCount > 0 && (
                                <View style={styles.badge}>
                                    <Text style={styles.badgeText}>{notifCount > 99 ? '99+' : notifCount}</Text>
                                </View>
                            )}
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.iconBtn, { backgroundColor: '#dc2626' }]} onPress={() => navigation.replace("Login")}>
                            <MaterialCommunityIcons name="logout" size={20} color="#fff" />
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Tap-outside Backdrop to dismiss dropdown */}
                {dropdownVisible && (
                    <TouchableWithoutFeedback onPress={() => setDropdownVisible(false)}>
                        <View style={styles.dropdownBackdrop} />
                    </TouchableWithoutFeedback>
                )}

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
                                        dayName={group.day}
                                        onMark={handleMarkPress}
                                        onView={handleViewPress}
                                        onSwap={handleOpenSwapModal}
                                        onCancel={handleCancelClass}
                                    />
                                ))}
                            </View>
                        ))
                    )}
                </ScrollView>
            </View>

            {/* Swap Modal */}
            <Modal
                visible={swapModalOpen}
                transparent={true}
                animationType="slide"
                onRequestClose={() => setSwapModalOpen(false)}
            >
                <View style={styles.swapModalOverlay}>
                    <View style={styles.swapModalContainer}>
                        <View style={styles.swapHeaderRow}>
                            <View style={styles.swapHeaderLeft}>
                                <View style={styles.swapIconBadge}>
                                    <MaterialCommunityIcons name="swap-horizontal" size={22} color="#176734" />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.swapTitle}>Request Class Swap</Text>
                                    <Text style={styles.swapSubtitle}>
                                        {selectedSwapItem?.Subject} ({selectedSwapItem?.Section})
                                    </Text>
                                </View>
                            </View>
                            <TouchableOpacity onPress={() => setSwapModalOpen(false)}>
                                <Icon name="close" size={24} color="#666" />
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false}>
                            <Text style={styles.swapSectionLabel}>1. Select Target Date</Text>
                            <TouchableOpacity
                                style={styles.datePickerTrigger}
                                onPress={() => setSwapDatePickerOpen(!swapDatePickerOpen)}
                                disabled={dateOptions.length === 0}
                            >
                                <Text style={styles.datePickerText}>
                                    {selectedSwapDate ? selectedSwapDate.label : (loadingTeachers ? "Loading available dates..." : "No swap dates available")}
                                </Text>
                                <Icon name={swapDatePickerOpen ? "keyboard-arrow-up" : "keyboard-arrow-down"} size={20} color="#176734" />
                            </TouchableOpacity>

                            {swapDatePickerOpen && dateOptions.length > 0 && (
                                <View style={styles.dateOptionsDropdown}>
                                    {dateOptions.map((d, index) => (
                                        <TouchableOpacity
                                            key={index}
                                            style={[
                                                styles.dateOptionItemSwap,
                                                selectedSwapDate?.value === d.value && { backgroundColor: "#f0fdf4" }
                                            ]}
                                            onPress={() => handleSelectSwapDate(d)}
                                        >
                                            <Text style={[
                                                styles.dateOptionTextSwap,
                                                selectedSwapDate?.value === d.value && { color: "#176734", fontWeight: "bold" }
                                            ]}>
                                                {d.label}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            )}

                            <Text style={[styles.swapSectionLabel, { marginTop: 20 }]}>
                                2. Select Available Teacher & Slot {selectedSwapDate ? `(${selectedSwapDate.day})` : ""}
                            </Text>
                            {loadingTeachers ? (
                                <ActivityIndicator color="#176734" style={{ marginVertical: 20 }} />
                            ) : eligibleTeachers.length === 0 ? (
                                <View style={{ padding: 20, alignItems: 'center', backgroundColor: '#f9fafb', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb', marginTop: 10 }}>
                                    <MaterialCommunityIcons name="calendar-clock" size={32} color="#9ca3af" />
                                    <Text style={{ marginTop: 8, fontSize: 13, color: '#6b7280', textAlign: 'center', fontWeight: '500' }}>
                                        {dateOptions.length === 0
                                            ? `No eligible ${getSlotCategory(selectedSwapItem) === 'lab' ? 'Lab' : 'LT'} classes found for ${selectedSwapItem?.Section} to swap with.`
                                            : `No matching ${getSlotCategory(selectedSwapItem) === 'lab' ? 'Lab' : 'LT'} classes found for other teachers on ${selectedSwapDate?.day || "this day"}.`}
                                    </Text>
                                </View>
                            ) : (
                                <View style={{ gap: 10, marginTop: 5 }}>
                                    {eligibleTeachers.map((t, idx) => {
                                        const isSelected = !!selectedTeacher && selectedTeacher.slotKey === t.slotKey;
                                        return (
                                            <TouchableOpacity
                                                key={t.slotKey || t.TimetableId || idx}
                                                style={[
                                                    styles.teacherSlotCard,
                                                    isSelected && styles.teacherSlotSelected
                                                ]}
                                                onPress={() => setSelectedTeacher(t)}
                                                activeOpacity={0.85}
                                            >
                                                <View style={styles.teacherAvatar}>
                                                    <Text style={styles.avatarText}>{t.Initials || "T"}</Text>
                                                </View>

                                                <View style={{ flex: 1 }}>
                                                    <Text style={styles.teacherNameText}>{t.TeacherName}</Text>
                                                    <Text style={styles.teacherSubjectText}>{t.Subject} · {t.Section}</Text>
                                                    <View style={styles.slotDetailRow}>
                                                        <Feather name="clock" size={12} color="#666" />
                                                        <Text style={styles.slotDetailText}>{t.Time}</Text>
                                                        <Ionicons name="location-outline" size={12} color="#666" style={{ marginLeft: 8 }} />
                                                        <Text style={styles.slotDetailText}>{t.Room}</Text>
                                                    </View>
                                                </View>

                                                {/* Selection Radio Indicator */}
                                                <Ionicons
                                                    name={isSelected ? "radio-button-on" : "radio-button-off"}
                                                    size={20}
                                                    color={isSelected ? "#176734" : "#cbd5e1"}
                                                    style={{ marginLeft: 8 }}
                                                />
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            )}

                            <View style={{ marginTop: 25, gap: 12 }}>
                                <TouchableOpacity
                                    style={[
                                        styles.sendSwapBtn,
                                        (!selectedTeacher || submittingSwap) && styles.sendSwapBtnDisabled
                                    ]}
                                    disabled={!selectedTeacher || submittingSwap}
                                    onPress={handleSendSwapRequest}
                                    activeOpacity={0.8}
                                >
                                    {submittingSwap ? (
                                        <ActivityIndicator color="#fff" size="small" />
                                    ) : (
                                        <>
                                            <Feather name="send" size={16} color={selectedTeacher ? "#fff" : "#9ca3af"} style={{ marginRight: 8 }} />
                                            <Text style={[styles.sendSwapBtnText, !selectedTeacher && { color: "#9ca3af" }]}>
                                                Send Swap Request
                                            </Text>
                                        </>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </ScrollView>
                    </View>
                </View>
            </Modal>

            {/* ── CANCEL CLASS MODAL (WITH REASON) ── */}
            <Modal visible={cancelModalVisible} transparent animationType="fade">
                <View style={styles.cancelModalOverlay}>
                    <View style={styles.cancelModalContainer}>
                        <View style={styles.cancelModalHeader}>
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                <View style={styles.cancelIconCircle}>
                                    <Icon name="event-busy" size={22} color="#dc2626" />
                                </View>
                                <View style={{ marginLeft: 12 }}>
                                    <Text style={styles.cancelModalTitle}>Cancel Class</Text>
                                    <Text style={styles.cancelModalSubtitle}>
                                        {cancellingClassItem ? `${cancellingClassItem.Subject} • ${cancellingClassItem.Section}` : ''}
                                    </Text>
                                </View>
                            </View>
                            <TouchableOpacity onPress={() => setCancelModalVisible(false)}>
                                <Icon name="close" size={22} color="#6b7280" />
                            </TouchableOpacity>
                        </View>

                        <View style={{ padding: 18 }}>
                            <Text style={styles.cancelReasonLabel}>Reason for Cancellation *</Text>
                            <TextInput
                                style={styles.cancelReasonInput}
                                placeholder="e.g., Medical emergency, University event, Sick leave..."
                                placeholderTextColor="#9ca3af"
                                multiline
                                numberOfLines={3}
                                value={cancelReason}
                                onChangeText={setCancelReason}
                            />
                            <Text style={styles.cancelNoticeText}>
                                📢 Students and Admin will be notified immediately. Admin will schedule a makeup slot for reschedule.
                            </Text>

                            <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
                                <TouchableOpacity
                                    style={styles.cancelModalBackBtn}
                                    onPress={() => setCancelModalVisible(false)}
                                    disabled={isSubmittingCancel}
                                >
                                    <Text style={styles.cancelModalBackText}>Keep Class</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={[styles.cancelModalConfirmBtn, isSubmittingCancel && { opacity: 0.6 }]}
                                    onPress={submitCancelClass}
                                    disabled={isSubmittingCancel}
                                >
                                    {isSubmittingCancel ? (
                                        <ActivityIndicator size="small" color="#fff" />
                                    ) : (
                                        <>
                                            <Icon name="check" size={18} color="#fff" style={{ marginRight: 6 }} />
                                            <Text style={styles.cancelModalConfirmText}>Confirm Cancel</Text>
                                        </>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </View>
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
    badge: { position: 'absolute', top: -5, right: -5, backgroundColor: '#dc2626', borderRadius: 10, minWidth: 18, height: 18, paddingHorizontal: 4, justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderColor: '#fff', zIndex: 99 },
    badgeText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },

    dayGroup: { backgroundColor: '#f0fdf4', borderRadius: 15, padding: 12, marginBottom: 20, borderWidth: 1, borderColor: '#176734' },
    dayTitle: { fontSize: 18, fontWeight: 'bold', color: '#176734', marginBottom: 12 },

    card: { backgroundColor: '#fff', borderRadius: 12, padding: 15, marginBottom: 12, borderWidth: 1, borderColor: '#e5e7eb', elevation: 2 },
    timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
    timeText: { marginLeft: 6, fontSize: 14, color: '#176734', fontWeight: 'bold' },
    locationBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#e8f5e9', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1, borderColor: '#c8e6c9' },
    locationTextBold: { marginLeft: 4, fontSize: 13, color: '#176734', fontWeight: 'bold' },
    subjectText: { fontSize: 18, fontWeight: 'bold', color: '#111', marginBottom: 4 },
    sectionText: { fontSize: 13, color: '#666', marginBottom: 12, lineHeight: 18 },
    
    // 4 Action Buttons Row: Mark | View | Swap | Cancel
    actionRow: { flexDirection: 'row', gap: 6, marginTop: 4 },
    markBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#059669', borderRadius: 25, paddingVertical: 10 },
    markBtnText: { marginLeft: 4, color: '#fff', fontWeight: 'bold', fontSize: 13 },
    viewBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', borderRadius: 25, paddingVertical: 10, borderWidth: 1.5, borderColor: '#176734' },
    viewBtnText: { marginLeft: 4, color: '#176734', fontWeight: 'bold', fontSize: 13 },
    swapBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#176734', borderRadius: 25, paddingVertical: 10 },
    swapBtnDisabled: { backgroundColor: '#9ca3af', opacity: 0.6 },
    swapBtnText: { marginLeft: 4, color: '#fff', fontWeight: 'bold', fontSize: 13 },
    onlineBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#eff6ff', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1, borderColor: '#bfdbfe' },
    onlineBadgeText: { fontSize: 11, fontWeight: 'bold', color: '#1d4ed8' },
    cancelBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#dc2626', borderRadius: 25, paddingVertical: 10 },
    cancelBtnText: { marginLeft: 4, color: '#fff', fontWeight: 'bold', fontSize: 13 },

    emptyContainer: { alignItems: 'center', marginTop: 50 },
    emptyText: { color: '#9ca3af', marginTop: 10 },

    // ── Proper Anchored Dropdown Styles (No popup modal) ──
    dropdownAnchorWrapper: {
        position: 'relative',
        zIndex: 1000,
    },
    dropdownBackdrop: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 990,
    },
    anchoredDropdownCard: {
        position: 'absolute',
        top: 42,
        left: 0,
        width: 220,
        backgroundColor: '#ffffff',
        borderRadius: 14,
        paddingVertical: 5,
        paddingHorizontal: 5,
        borderWidth: 1,
        borderColor: '#e5e7eb',
        elevation: 30,
        zIndex: 1001,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.18,
        shadowRadius: 10,
    },
    dropdownRowItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 10,
        borderRadius: 8,
    },
    dropdownRowItemActive: {
        backgroundColor: '#f0fdf4',
    },
    dropdownRowItemText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#374151',
    },
    dropdownRowItemTextActive: {
        color: '#176734',
        fontWeight: 'bold',
    },
    dropdownRowItemSub: {
        fontSize: 10,
        color: '#9ca3af',
        marginTop: 1,
    },
    dropdownRowDivider: {
        height: 1,
        backgroundColor: '#f3f4f6',
        marginHorizontal: 8,
    },

    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    dropdownMenu: { backgroundColor: '#fff', borderRadius: 15, width: '80%', padding: 10 },
    dropdownItem: { padding: 15, borderBottomWidth: 0.5, borderBottomColor: '#eee' },
    dropdownItemText: { fontSize: 16, color: '#176734', fontWeight: 'bold', textAlign: 'center' },

    // Swap Modal Styles
    swapModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 15 },
    swapModalContainer: { backgroundColor: '#fff', borderRadius: 20, width: '100%', maxHeight: '90%', padding: 20 },
    swapHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15, paddingBottom: 15, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
    swapHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
    swapIconBadge: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#e8f5e9', justifyContent: 'center', alignItems: 'center' },
    swapTitle: { fontSize: 18, fontWeight: 'bold', color: '#111827' },
    swapSubtitle: { fontSize: 12, color: '#6b7280', marginTop: 2 },
    swapSectionLabel: { fontSize: 14, fontWeight: '600', color: '#1f2937', marginBottom: 8 },
    datePickerTrigger: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#176734', borderRadius: 10, paddingHorizontal: 15, paddingVertical: 12, backgroundColor: '#fff' },
    datePickerText: { fontSize: 14, color: '#111', fontWeight: '500' },
    dateOptionsDropdown: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10, marginTop: 4, elevation: 4 },
    dateOptionItemSwap: { paddingHorizontal: 15, paddingVertical: 10, borderBottomWidth: 0.5, borderBottomColor: '#f3f4f6' },
    dateOptionTextSwap: { fontSize: 14, color: '#374151' },
    teacherSlotCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, padding: 12 },
    teacherSlotSelected: { borderColor: '#176734', backgroundColor: '#f0fdf4', borderWidth: 2 },
    teacherAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#176734', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
    avatarText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
    teacherNameText: { fontSize: 15, fontWeight: 'bold', color: '#111827' },
    teacherSubjectText: { fontSize: 13, color: '#6b7280', marginTop: 1, marginBottom: 4 },
    slotDetailRow: { flexDirection: 'row', alignItems: 'center' },
    slotDetailText: { fontSize: 12, color: '#666', marginLeft: 4 },
    sendSwapBtn: { flexDirection: 'row', backgroundColor: '#176734', borderRadius: 25, paddingVertical: 14, justifyContent: 'center', alignItems: 'center' },
    sendSwapBtnDisabled: { backgroundColor: '#f3f4f6', borderWidth: 1, borderColor: '#e5e7eb' },
    sendSwapBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },

    // Cancel Modal Styles
    cancelModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 },
    cancelModalContainer: { backgroundColor: '#fff', borderRadius: 16, width: '100%', maxWidth: 420, overflow: 'hidden', elevation: 5 },
    cancelModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
    cancelIconCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fee2e2', justifyContent: 'center', alignItems: 'center' },
    cancelModalTitle: { fontSize: 17, fontWeight: 'bold', color: '#111827' },
    cancelModalSubtitle: { fontSize: 13, color: '#6b7280', marginTop: 2 },
    cancelReasonLabel: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 6 },
    cancelReasonInput: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10, padding: 12, fontSize: 14, color: '#111827', backgroundColor: '#f9fafb', textAlignVertical: 'top', minHeight: 80 },
    cancelNoticeText: { fontSize: 12, color: '#6b7280', marginTop: 10, lineHeight: 18 },
    cancelModalBackBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: '#d1d5db', alignItems: 'center', justifyContent: 'center' },
    cancelModalBackText: { fontSize: 14, fontWeight: '600', color: '#4b5563' },
    cancelModalConfirmBtn: { flex: 1, flexDirection: 'row', paddingVertical: 12, borderRadius: 10, backgroundColor: '#dc2626', alignItems: 'center', justifyContent: 'center' },
    cancelModalConfirmText: { fontSize: 14, fontWeight: 'bold', color: '#fff' },

    sectionBadgeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        marginBottom: 6,
    },
    combineBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#d1fae5',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: '#a7f3d0',
    },
    combineBadgeText: {
        fontSize: 11,
        color: '#047857',
        fontWeight: 'bold',
    },
    singleBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#f3f4f6',
        paddingHorizontal: 7,
        paddingVertical: 2,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: '#e5e7eb',
    },
    singleBadgeText: {
        fontSize: 11,
        color: '#6b7280',
        fontWeight: '600',
    },
    coTeacherBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#f0fdf4',
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 6,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: '#bbf7d0',
    },
    coTeacherBannerText: {
        fontSize: 12,
        color: '#166534',
        flex: 1,
    },
});

export default TeacherScreen4_WeekTimetable;
