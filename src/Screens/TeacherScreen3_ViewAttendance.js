import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
    SafeAreaView,
    Text,
    View,
    TouchableOpacity,
    StyleSheet,
    Image,
    StatusBar,
    FlatList,
    ScrollView,
    TextInput,
    ActivityIndicator,
    Alert,
    Modal,
    Dimensions,
    Platform,
    BackHandler,
    Share,
    TouchableWithoutFeedback,
} from "react-native";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import MaterialIcons from "react-native-vector-icons/MaterialIcons";
import Ionicons from "react-native-vector-icons/Ionicons";
import { fetchApi, BASE_URL, getSessionUser, getTodayDateString } from "../services/api";
import { useFocusEffect } from "@react-navigation/native";

const STATUSBAR_HEIGHT = Platform.OS === "android" ? (StatusBar.currentHeight || 24) + 8 : 20;

// ── Colors ──
const GREEN_HEADER = "#008751";
const GREEN_DARK   = "#0e6f3b";
const GREEN_MID    = "#0e7245";
const GREEN_LIGHT  = "#e6f4ea";
const GREEN_TEXT   = "#008751";
const WHITE        = "#ffffff";
const GRAY_BG      = "#f3f4f6";
const GRAY_BORDER  = "#e2e8f0";
const GRAY_HEADER  = "#e8eee9";
const GRAY_TEXT    = "#6b7280";
const BLACK_TEXT   = "#111827";
const RED_BG       = "#fce8e6";
const RED_TEXT     = "#dc2626";

// Top BIIT Header Component
const BIITTopHeader = () => (
    <View style={styles.biitHeader}>
        <View style={styles.logoWrapper}>
            <Image
                source={require("../assets/images/logo_biit.jpg")}
                style={styles.logo}
                resizeMode="contain"
            />
            <View style={styles.headerTextContainer}>
                <Text style={styles.instituteName}>Barani Institute Of Information Technology</Text>
                <Text style={styles.portalName}>Attendance Portal</Text>
            </View>
        </View>
    </View>
);

const TeacherScreen3_ViewAttendance = ({ route, navigation }) => {
    const { 
        secId = 1, 
        subject = "Object Oriented Programming", 
        section = "BSSE-1B",
        dayName,
        date: routeDate,
        timetableId: routeTimetableId,
        timeSlot: routeTimeSlot,
        user: routeUser,
        coTeacherName,
        isCombineTeachers,
        myRole,
        seniorTeacher,
        juniorTeacher
    } = route.params || {};

    const activeUser = routeUser || (typeof getSessionUser === "function" ? getSessionUser() : null);

    const [students, setStudents] = useState([]);
    const [weeksData, setWeeksData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [searchText, setSearchText] = useState("");
    const [selectedStudent, setSelectedStudent] = useState(null);

    // Proper Anchored Dropdown States (No popup modals)
    const [weekDropdownOpen, setWeekDropdownOpen] = useState(false);
    const [slotDropdownOpen, setSlotDropdownOpen] = useState(false);
    const [sectionDropdownOpen, setSectionDropdownOpen] = useState(false);

    const toggleWeekDropdown = () => {
        setSlotDropdownOpen(false);
        setSectionDropdownOpen(false);
        setWeekDropdownOpen((prev) => !prev);
    };

    const toggleSlotDropdown = () => {
        setWeekDropdownOpen(false);
        setSectionDropdownOpen(false);
        setSlotDropdownOpen((prev) => !prev);
    };

    const toggleSectionDropdown = () => {
        setWeekDropdownOpen(false);
        setSlotDropdownOpen(false);
        setSectionDropdownOpen((prev) => !prev);
    };

    const closeAllDropdowns = () => {
        setWeekDropdownOpen(false);
        setSlotDropdownOpen(false);
        setSectionDropdownOpen(false);
    };

    // Selected Week (1..16 or null for All Weeks)
    const [selectedWeekNo, setSelectedWeekNo] = useState(null);

    // Selected Slot within active week: { date, timetable_id, time_slot, day }
    const [selectedSlot, setSelectedSlot] = useState(null);

    // Section Filter for combined classes: "ALL" or specific section name (e.g. "BSCS-1A")
    const [selectedSectionFilter, setSelectedSectionFilter] = useState("ALL");

    // Proof image preview modal (Supports multiple photos)
    const [imageModalVisible, setImageModalVisible] = useState(false);
    const [proofImageUrls, setProofImageUrls] = useState([]);
    const [activeProofIndex, setActiveProofIndex] = useState(0);
    const [fetchingImage, setFetchingImage] = useState(false);

    // Blockchain Ledger Modal States
    const [blockchainModalOpen, setBlockchainModalOpen] = useState(false);
    const [blockchainLoading, setBlockchainLoading] = useState(false);
    const [blockchainData, setBlockchainData] = useState(null);
    const [blockchainVerify, setBlockchainVerify] = useState(null);
    const [verifyingChain, setVerifyingChain] = useState(false);

    const openBlockchainLedger = async () => {
        setBlockchainModalOpen(true);
        setBlockchainLoading(true);
        setBlockchainVerify(null);
        try {
            const { fetchApi } = require("../services/api");
            const res = await fetchApi("/api/attendance/blockchain/ledger");
            setBlockchainData(res);
        } catch (err) {
            setBlockchainData({ online: false, message: err.message || "Failed to load blockchain ledger.", chain: [] });
        } finally {
            setBlockchainLoading(false);
        }
    };

    const handleVerifyChain = async () => {
        setVerifyingChain(true);
        try {
            const { fetchApi } = require("../services/api");
            const res = await fetchApi("/api/attendance/blockchain/verify");
            setBlockchainVerify(res);
        } catch (err) {
            setBlockchainVerify({ online: false, valid: false, reason: err.message || "Verification failed." });
        } finally {
            setVerifyingChain(false);
        }
    };

    const targetDayName = (dayName || "").trim().toLowerCase();

    // Helper to safely parse dates without UTC timezone shift
    const parseIsoDate = (dateVal) => {
        if (!dateVal) return null;
        const clean = String(dateVal).split("T")[0];
        const parts = clean.split("-");
        if (parts.length === 3) {
            return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 12, 0, 0);
        }
        return new Date(dateVal);
    };

    // Helper to check if an attendance record date is older than 7 days (Permanently Locked)
    const isAttendanceLocked = (dateVal) => {
        if (!dateVal) return false;
        try {
            const d = parseIsoDate(dateVal);
            if (!d || isNaN(d.getTime())) return false;
            const today = new Date();
            const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12, 0, 0);
            const recordMid = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0);
            const diffDays = Math.floor((todayMid.getTime() - recordMid.getTime()) / (1000 * 60 * 60 * 24));
            return diffDays > 7;
        } catch {
            return false;
        }
    };

    const calculateWeekFromDate = (dateVal) => {
        try {
            const d = parseIsoDate(dateVal);
            if (!d) return 11;
            const semStart = new Date(2026, 8, 2, 12, 0, 0); // 2026-09-02
            const diffDays = Math.floor((d.getTime() - semStart.getTime()) / (1000 * 60 * 60 * 24));
            const wk = Math.floor(diffDays / 7) + 1;
            return Math.max(1, Math.min(16, wk));
        } catch {
            return 11;
        }
    };

    const formatDateShort = (dateVal) => {
        try {
            const d = parseIsoDate(dateVal);
            if (!d || isNaN(d.getTime())) return String(dateVal);
            const day = String(d.getDate()).padStart(2, "0");
            const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
            const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
            return `${days[d.getDay()]}, ${day} ${months[d.getMonth()]}`;
        } catch {
            return String(dateVal);
        }
    };

    const formatDateStr = (dateVal) => {
        if (!dateVal) return "";
        try {
            const d = parseIsoDate(dateVal);
            if (!d || isNaN(d.getTime())) return String(dateVal);
            const day = String(d.getDate()).padStart(2, "0");
            const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
            return `${day}-${months[d.getMonth()]}-${d.getFullYear()}`;
        } catch {
            return String(dateVal);
        }
    };

    const formatDayStr = (dateVal, fallbackDay) => {
        if (fallbackDay) return fallbackDay;
        if (!dateVal) return "";
        try {
            const d = parseIsoDate(dateVal);
            if (!d || isNaN(d.getTime())) return "";
            const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
            return days[d.getDay()];
        } catch {
            return "";
        }
    };

    // 16-Week Structure generator fallback
    const fallbackWeeks = useMemo(() => {
        const base = new Date(2026, 8, 2, 12, 0, 0); // 2026-09-02
        const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const list = [];
        const today = new Date();
        for (let i = 1; i <= 16; i++) {
            const wStart = new Date(base.getTime() + (i - 1) * 7 * 24 * 60 * 60 * 1000);
            const wEnd = new Date(wStart.getTime() + 6 * 24 * 60 * 60 * 1000);
            const isCurrent = today >= wStart && today <= new Date(wEnd.getTime() + 24 * 60 * 60 * 1000);
            list.push({
                week_no: i,
                label: `Week ${i}`,
                date_range: `${months[wStart.getMonth()]} ${String(wStart.getDate()).padStart(2, "0")} - ${months[wEnd.getMonth()]} ${String(wEnd.getDate()).padStart(2, "0")}`,
                start_date: getTodayDateString(wStart),
                end_date: getTodayDateString(wEnd),
                is_current: isCurrent,
                classes_held: 0,
                slots: []
            });
        }
        return list;
    }, []);

    const allWeeks = useMemo(() => {
        if (weeksData && Array.isArray(weeksData.weeks) && weeksData.weeks.length > 0) {
            return weeksData.weeks;
        }
        return fallbackWeeks;
    }, [weeksData, fallbackWeeks]);

    const activeWeek = useMemo(() => {
        if (!selectedWeekNo) return null;
        return allWeeks.find((w) => w.week_no === selectedWeekNo) || null;
    }, [allWeeks, selectedWeekNo]);

    const activeWeekSlots = useMemo(() => {
        if (!activeWeek || !Array.isArray(activeWeek.slots)) return [];
        const map = new Map();
        for (const slot of activeWeek.slots) {
            const key = `${slot.date || ''}_${(slot.time_slot || slot.time || '').replace(/\s+/g, '').toLowerCase()}`;
            if (!map.has(key)) {
                map.set(key, slot);
            } else if (slot.is_marked && !map.get(key).is_marked) {
                map.set(key, slot);
            }
        }
        return Array.from(map.values());
    }, [activeWeek]);

    const currentWeekNo = useMemo(() => {
        if (weeksData && weeksData.current_week) return weeksData.current_week;
        const curr = allWeeks.find((w) => w.is_current);
        return curr ? curr.week_no : 11;
    }, [weeksData, allWeeks]);

    // Extract unique sections for combined class filter
    const availableSections = useMemo(() => {
        const set = new Set();
        (students || []).forEach((s) => {
            const sec = s.SectionName || s.SecName;
            if (sec) set.add(sec.trim());
        });
        return Array.from(set).sort();
    }, [students]);

    // Clean section display string (Truncates giant list of 14 sections)
    const sectionDisplayInfo = useMemo(() => {
        if (availableSections.length > 1) {
            return {
                title: `${availableSections.length} Sections Combined`,
                isCombined: true,
                count: availableSections.length
            };
        }
        const singleSec = availableSections[0] || section || "Section";
        return {
            title: singleSec,
            isCombined: false,
            count: 1
        };
    }, [availableSections, section]);

    // Load data from backend
    const loadAttendanceData = async () => {
        if (secId === undefined || secId === null) {
            setStudents([]);
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            const [attRes, weeksRes] = await Promise.allSettled([
                fetchApi(`/api/attendance/section/${secId}`),
                fetchApi(`/api/attendance/section/${secId}/weeks`),
            ]);

            const rawStudents = attRes.status === "fulfilled" && Array.isArray(attRes.value)
                ? attRes.value
                : [];
            setStudents(rawStudents);

            if (weeksRes.status === "fulfilled" && weeksRes.value && Array.isArray(weeksRes.value.weeks)) {
                setWeeksData(weeksRes.value);
                const cWeek = weeksRes.value.current_week || 11;
                setSelectedWeekNo((prev) => (prev === null ? cWeek : prev));

                const weekItem = weeksRes.value.weeks.find((w) => w.week_no === cWeek);
                if (weekItem && Array.isArray(weekItem.slots) && weekItem.slots.length > 0) {
                    if (routeTimetableId) {
                        const matched = weekItem.slots.find(
                            (s) => String(s.timetable_id) === String(routeTimetableId)
                        );
                        setSelectedSlot(matched || weekItem.slots[0]);
                    } else {
                        setSelectedSlot(weekItem.slots[0]);
                    }
                }
            }
        } catch (error) {
            console.log("Attendance API error:", error?.message);
            setStudents([]);
        } finally {
            setLoading(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            loadAttendanceData();
        }, [secId])
    );

    useEffect(() => {
        loadAttendanceData();
    }, [secId]);

    // Handle Android hardware back button
    useFocusEffect(
        useCallback(() => {
            const onBackPress = () => {
                if (selectedStudent) {
                    setSelectedStudent(null);
                    return true;
                }
                if (navigation.canGoBack()) {
                    navigation.goBack();
                    return true;
                }
                navigation.navigate("TeacherMainScreen", activeUser ? { user: activeUser } : undefined);
                return true;
            };
            const subscription = BackHandler.addEventListener("hardwareBackPress", onBackPress);
            return () => {
                if (subscription && typeof subscription.remove === "function") {
                    subscription.remove();
                } else if (typeof BackHandler.removeEventListener === "function") {
                    BackHandler.removeEventListener("hardwareBackPress", onBackPress);
                }
            };
        }, [selectedStudent, navigation, activeUser])
    );

    // Keep slot in sync when week changes
    useEffect(() => {
        if (activeWeekSlots.length > 0) {
            const exists = activeWeekSlots.find(
                (s) =>
                    selectedSlot &&
                    s.date === selectedSlot.date &&
                    (String(s.timetable_id) === String(selectedSlot.timetable_id) ||
                     ((s.time_slot || s.time || "").replace(/\s+/g, "").toLowerCase() ===
                      (selectedSlot.time_slot || selectedSlot.time || "").replace(/\s+/g, "").toLowerCase()))
            );
            if (!exists) {
                setSelectedSlot(activeWeekSlots[0]);
            }
        } else {
            setSelectedSlot(null);
        }
    }, [selectedWeekNo, activeWeekSlots]);

    // Filter and sort students:
    // 1. By Section Filter
    // 2. By Search Text
    // 3. Sequenced by Section Name, then by Registration Number (RollNo) in ascending order!
    const filteredStudents = useMemo(() => {
        let list = [...(students || [])];

        // 1. Section Filter
        if (selectedSectionFilter !== "ALL") {
            list = list.filter((s) => {
                const sSec = (s.SectionName || s.SecName || "").trim();
                return sSec.toLowerCase() === selectedSectionFilter.toLowerCase();
            });
        }

        // 2. Search Text
        if (searchText.trim()) {
            const q = searchText.toLowerCase();
            list = list.filter(
                (s) =>
                    (s.Name && s.Name.toLowerCase().includes(q)) ||
                    (s.RollNo && s.RollNo.toLowerCase().includes(q)) ||
                    (s.StudentId && String(s.StudentId).includes(q))
            );
        }

        // 3. Sort by Section Name ASC, then Registration Number ASC
        list.sort((a, b) => {
            const secA = (a.SectionName || a.SecName || "").toLowerCase();
            const secB = (b.SectionName || b.SecName || "").toLowerCase();
            if (secA !== secB) {
                return secA.localeCompare(secB);
            }
            const rollA = (a.RollNo || a.StudentId || "").toLowerCase();
            const rollB = (b.RollNo || b.StudentId || "").toLowerCase();
            return rollA.localeCompare(rollB);
        });

        return list;
    }, [students, selectedSectionFilter, searchText]);

    // Helper to match student attendance item to slot (supports combined sections timetable IDs and time matching)
    const isAttendanceForSlot = (att, slot) => {
        if (!att || !slot) return false;
        const attDate = att.Date ? String(att.Date).split("T")[0] : "";
        const slotDate = slot.date ? String(slot.date).split("T")[0] : "";
        if (attDate !== slotDate) return false;

        const attTtId = att.TimetableId || att.timetable_id;
        const slotTtId = slot.timetable_id;
        const allSlotTtIds = Array.isArray(slot.all_timetable_ids)
            ? slot.all_timetable_ids.map(String)
            : (slotTtId ? [String(slotTtId)] : []);

        if (attTtId && allSlotTtIds.length > 0 && allSlotTtIds.includes(String(attTtId))) {
            return true;
        }

        const attTime = (att.TimeSlot || att.time_slot || att.time || "").replace(/\s+/g, "").toLowerCase();
        const slotTime = (slot.time_slot || slot.time || "").replace(/\s+/g, "").toLowerCase();
        if (attTime && slotTime && attTime === slotTime) {
            return true;
        }

        if (!attTtId && !slotTtId) return true;
        return false;
    };

    // Live Stats calculation for selected slot & section filter
    const currentSlotStats = useMemo(() => {
        if (!selectedSlot) {
            return { present: 0, absent: 0, total: filteredStudents.length, percentage: 0 };
        }
        let present = 0;
        let absent = 0;

        filteredStudents.forEach((st) => {
            const match = (st.Attendance || []).find((a) => isAttendanceForSlot(a, selectedSlot));
            if (match) {
                if (match.Status === "Present") present++;
                else if (match.Status === "Absent") absent++;
            }
        });

        const total = present + absent;
        const pct = total > 0 ? Math.round((present / total) * 100) : 0;
        return { present, absent, total, percentage: pct };
    }, [filteredStudents, selectedSlot]);

    // Toggle attendance for student on selected slot (Instant DB sync)
    const handleToggleStudentSlot = async (studentItem, slot) => {
        if (!slot || !slot.date) return;
        const targetDate = String(slot.date).split("T")[0];
        if (isAttendanceLocked(targetDate)) {
            Alert.alert(
                "🔒 Attendance Locked",
                "Attendance for classes older than 7 days is permanently locked. Only Admin can modify locked records."
            );
            return;
        }

        const targetTtId = slot.timetable_id ? String(slot.timetable_id) : null;
        const currentAtt = (studentItem.Attendance || []).find((a) => isAttendanceForSlot(a, slot));

        const currentStatus = currentAtt?.Status || "Present";
        const newStatus = currentStatus === "Present" ? "Absent" : "Present";
        const attId = currentAtt?.AttId;

        const prevStudents = students;

        // Optimistically update students state
        const updatedStudents = students.map((st) => {
            if (st.StudentId !== studentItem.StudentId) return st;
            let found = false;
            const newAtt = (st.Attendance || []).map((att) => {
                if (isAttendanceForSlot(att, slot)) {
                    found = true;
                    return { ...att, Status: newStatus };
                }
                return att;
            });
            if (!found) {
                newAtt.push({
                    AttId: attId || Math.floor(Math.random() * 900000) + 100000,
                    Date: targetDate,
                    Status: newStatus,
                    Day: slot.day || targetDayName || "",
                    TimetableId: targetTtId ? parseInt(targetTtId, 10) : null,
                    timetable_id: targetTtId ? parseInt(targetTtId, 10) : null,
                    TimeSlot: slot.time_slot || slot.time,
                    WeekNo: selectedWeekNo,
                });
            }
            const pCount = newAtt.filter((a) => a.Status === "Present").length;
            const tCount = newAtt.length;
            const newPerc = tCount > 0 ? Math.round((pCount / tCount) * 1000) / 10 : 0;
            return { ...st, Attendance: newAtt, Percentage: newPerc };
        });

        setStudents(updatedStudents);

        // Sync with backend API
        try {
            if (attId) {
                await fetchApi("/api/attendance/update", {
                    method: "POST",
                    body: JSON.stringify({
                        Changes: [{ AttId: attId, Status: newStatus }],
                    }),
                });
            } else if (secId) {
                await fetchApi("/api/attendance/mark", {
                    method: "POST",
                    body: JSON.stringify({
                        SecId: secId,
                        Date: targetDate,
                        TimetableId: targetTtId ? parseInt(targetTtId, 10) : null,
                        TimeSlot: slot.time_slot || slot.time,
                        Students: [{ StudentId: studentItem.StudentId, Status: newStatus }],
                    }),
                });
            }
        } catch (err) {
            setStudents(prevStudents);
            Alert.alert("Attendance Locked", err?.message || "Could not sync attendance update.");
        }
    };

    // Toggle status in Screen 2 (Student Detail View)
    const handleToggleAttendanceStatus = async (attRecord) => {
        if (!attRecord) return;
        if (isAttendanceLocked(attRecord.Date)) {
            Alert.alert(
                "🔒 Attendance Locked",
                "Attendance for classes older than 7 days is permanently locked. Only Admin can modify locked records."
            );
            return;
        }

        const newStatus = attRecord.Status === "Present" ? "Absent" : "Present";
        const attId = attRecord.AttId;

        const prevStudents = students;
        const prevSelectedStudent = selectedStudent;

        const updatedStudents = students.map((st) => {
            if (st.StudentId !== selectedStudent.StudentId) return st;
            const newAtt = (st.Attendance || []).map((att) => {
                const isExactAttId = attId && att.AttId === attId;
                const isSameSlot = !attId && att.Date === attRecord.Date &&
                    (attRecord.TimetableId ? String(att.TimetableId || att.timetable_id) === String(attRecord.TimetableId) : true);
                if (isExactAttId || isSameSlot) {
                    return { ...att, Status: newStatus };
                }
                return att;
            });
            const pCount = newAtt.filter((a) => a.Status === "Present").length;
            const tCount = newAtt.length;
            const newPerc = tCount > 0 ? Math.round((pCount / tCount) * 1000) / 10 : 0;
            return { ...st, Attendance: newAtt, Percentage: newPerc };
        });

        setStudents(updatedStudents);
        const updatedSel = updatedStudents.find((s) => s.StudentId === selectedStudent.StudentId);
        if (updatedSel) setSelectedStudent(updatedSel);

        try {
            if (attId) {
                await fetchApi("/api/attendance/update", {
                    method: "POST",
                    body: JSON.stringify({
                        Changes: [{ AttId: attId, Status: newStatus }],
                    }),
                });
            } else if (secId) {
                await fetchApi("/api/attendance/mark", {
                    method: "POST",
                    body: JSON.stringify({
                        SecId: secId,
                        Date: attRecord.Date,
                        TimetableId: attRecord.TimetableId,
                        Students: [{ StudentId: selectedStudent.StudentId, Status: newStatus }],
                    }),
                });
            }
        } catch (err) {
            setStudents(prevStudents);
            if (prevSelectedStudent) setSelectedStudent(prevSelectedStudent);
            Alert.alert("Attendance Locked", err?.message || "Failed to sync attendance update with database.");
        }
    };

    // Open class proof image(s) - Supports Multiple Photos
    const handleOpenProofImage = async (attRecord) => {
        try {
            setFetchingImage(true);
            setProofImageUrls([]);
            setActiveProofIndex(0);

            let urls = [];
            if (attRecord.PictureProof) {
                const parts = String(attRecord.PictureProof).split(/[;,]/).filter(Boolean);
                urls = parts.map(p => {
                    const cleanPath = p.trim().replace(/\\/g, "/").replace(/^\/+/, "");
                    return cleanPath.startsWith("http") ? cleanPath : `${BASE_URL}/${cleanPath}`;
                });
            }

            if (urls.length === 0) {
                const targetSecId = secId || 1;
                const formattedDate = attRecord.Date ? attRecord.Date.split("T")[0] : getTodayDateString();
                const ttParam = attRecord.TimetableId ? `&timetableId=${attRecord.TimetableId}` : "";
                const res = await fetchApi(`/api/attendance/proof/get?secId=${targetSecId}&date=${formattedDate}${ttParam}`);

                if (res?.filePaths && Array.isArray(res.filePaths) && res.filePaths.length > 0) {
                    urls = res.filePaths.map(p => {
                        const cleanPath = p.trim().replace(/\\/g, "/").replace(/^\/+/, "");
                        return cleanPath.startsWith("http") ? cleanPath : `${BASE_URL}/${cleanPath}`;
                    });
                } else if (res?.filePath) {
                    const cleanPath = res.filePath.trim().replace(/\\/g, "/").replace(/^\/+/, "");
                    urls = [cleanPath.startsWith("http") ? cleanPath : `${BASE_URL}/${cleanPath}`];
                }
            }

            if (urls.length > 0) {
                setProofImageUrls(urls);
                setActiveProofIndex(0);
                setImageModalVisible(true);
            } else {
                Alert.alert(
                    "📷 Proof Photos",
                    `No proof photo was uploaded for this class slot (${formatDateStr(attRecord.Date)}).`
                );
            }
        } catch (err) {
            Alert.alert("📷 Proof Photos", "Could not load proof photos.");
        } finally {
            setFetchingImage(false);
        }
    };

    // Export Section Attendance Report to Excel / CSV format
    const handleExportSectionReport = async () => {
        try {
            const secLabel = selectedSectionFilter === "ALL" ? "All Sections" : selectedSectionFilter;
            const secParam = secId || 1;

            // Trigger backend export which saves to D:\Fyp_Project\Reports\
            try {
                await fetchApi(`/api/attendance/export/section?secId=${secParam}&courseName=${encodeURIComponent(subject)}&sectionName=${encodeURIComponent(secLabel)}`);
            } catch (apiErr) {
                console.warn("Backend export warning:", apiErr);
            }

            // Build CSV text for instant sharing/saving on device
            let csv = "\uFEFFBarani Institute of Information Technology (BIIT)\n";
            csv += "Course Attendance Report\n";
            csv += `Course:,"${subject}"\n`;
            csv += `Section:,"${secLabel}"\n`;
            csv += `Total Students:,${filteredStudents.length}\n`;
            csv += `Date:,"${new Date().toLocaleDateString()}"\n\n`;
            csv += "Sr #,Registration No,Student Name,Section,Total Classes Held,Classes Attended (Present),Classes Absent,Attendance Percentage,Eligibility Status\n";

            filteredStudents.forEach((st, idx) => {
                const total = (st.Attendance || []).length;
                const present = (st.Attendance || []).filter(a => a.Status === "Present").length;
                const absent = total - present;
                const pct = st.Percentage !== undefined ? `${st.Percentage}%` : (total > 0 ? `${Math.round(present / total * 100)}%` : "0%");
                const isShort = (st.Percentage || 0) < 75;
                const status = isShort ? "Short Attendance (<75%)" : "Eligible";
                const stSec = st.SectionName || st.SecName || secLabel;
                csv += `${idx + 1},"${st.RollNo || st.StudentId}","${st.Name}","${stSec}",${total},${present},${absent},${pct},"${status}"\n`;
            });

            Alert.alert(
                "📊 Attendance Report Exported",
                `Report for ${secLabel} (${filteredStudents.length} students) has been generated successfully.\n\nFile saved on server at:\nD:\\Fyp_Project\\Reports\\\n\nWould you like to share or open the Excel report?`,
                [
                    { text: "Done", style: "cancel" },
                    {
                        text: "Share / Save File",
                        onPress: async () => {
                            try {
                                await Share.share({
                                    title: `Attendance_${secLabel}.csv`,
                                    message: csv,
                                });
                            } catch (e) {
                                console.log("Share error:", e);
                            }
                        }
                    }
                ]
            );
        } catch (error) {
            console.error("Export section error:", error);
            Alert.alert("Export Error", "Could not generate attendance report.");
        }
    };

    // Export Single Student Attendance History to Excel / CSV format
    const handleExportStudentReport = async () => {
        if (!selectedStudent) return;
        try {
            const stSec = selectedStudent.SectionName || selectedStudent.SecName || section;
            const attList = selectedStudent.Attendance || [];
            const total = attList.length;
            const attended = attList.filter(a => a.Status === "Present").length;
            const absent = total - attended;
            const pct = selectedStudent.Percentage !== undefined ? `${selectedStudent.Percentage}%` : "0%";
            const isShort = (selectedStudent.Percentage || 0) < 75;

            // Trigger backend export which saves to D:\Fyp_Project\Reports\
            try {
                await fetchApi(`/api/attendance/export/student?sid=${selectedStudent.StudentId || selectedStudent.RollNo}&secId=${secId}&courseName=${encodeURIComponent(subject)}`);
            } catch (apiErr) {
                console.warn("Backend student export warning:", apiErr);
            }

            let csv = "\uFEFFBarani Institute of Information Technology (BIIT)\n";
            csv += "Student Attendance Detail Report\n";
            csv += `Student Name:,"${selectedStudent.Name}"\n`;
            csv += `Registration No:,"${selectedStudent.RollNo}"\n`;
            csv += `Section:,"${stSec}"\n`;
            csv += `Course:,"${subject}"\n`;
            csv += `Total Classes Held:,${total}\n`;
            csv += `Classes Attended (Present):,${attended}\n`;
            csv += `Classes Absent:,${absent}\n`;
            csv += `Attendance Percentage:,${pct}\n`;
            csv += `Eligibility Status:,"${isShort ? "Short Attendance (<75%)" : "Eligible"}"\n`;
            csv += `Generated Date:,"${new Date().toLocaleDateString()}"\n\n`;
            csv += "Sr #,Week,Lecture in Week,Date,Day,Time Slot,Attendance Status\n";

            attList.forEach((att, idx) => {
                const wk = att.WeekNo || calculateWeekFromDate(att.Date);
                const lec = att.LectureNo || (idx + 1);
                const dStr = formatDateStr(att.Date);
                const day = formatDayStr(att.Date, att.Day);
                const slot = att.TimeSlot || (selectedSlot?.time_slot || "3:00 - 4:00");
                csv += `${idx + 1},Week ${wk},Lecture ${lec},"${dStr}","${day}","${slot}","${att.Status}"\n`;
            });

            Alert.alert(
                "📊 Student Record Exported",
                `Attendance report for ${selectedStudent.Name} (${selectedStudent.RollNo}) generated.\n\nClasses: ${attended} Present / ${total} Held (${pct})\nSaved on server: D:\\Fyp_Project\\Reports\\\n\nWould you like to share or open the Excel report?`,
                [
                    { text: "Done", style: "cancel" },
                    {
                        text: "Share / Save File",
                        onPress: async () => {
                            try {
                                await Share.share({
                                    title: `Attendance_${selectedStudent.RollNo}.csv`,
                                    message: csv,
                                });
                            } catch (e) {
                                console.log("Share error:", e);
                            }
                        }
                    }
                ]
            );
        } catch (e) {
            console.error("Export student error:", e);
            Alert.alert("Export Error", "Could not export student attendance.");
        }
    };

    // Navigate to Mark Attendance Screen
    const handleMarkAttendanceDirectly = () => {
        const targetDate = selectedSlot?.date
            ? selectedSlot.date.split("T")[0]
            : (activeWeek?.start_date || getTodayDateString());

        const classD = new Date(targetDate);
        const today = new Date(getTodayDateString());
        const daysPassed = Math.floor((today - classD) / (1000 * 60 * 60 * 24));
        if (daysPassed > 7) {
            Alert.alert("Attendance Locked", "This class is older than 7 days. Attendance is permanently locked and cannot be updated.");
            return;
        }

        navigation.navigate("TeacherScreen2_Attendance", {
            secId: secId,
            subject: subject,
            section: section,
            dayName: selectedSlot?.day || dayName,
            date: targetDate,
            timetableId: selectedSlot?.timetable_id || routeTimetableId,
            timeSlot: selectedSlot?.time_slot || selectedSlot?.time || routeTimeSlot,
            slotLabel: selectedSlot?.slot_label,
            slotType: selectedSlot?.slot_type,
            user: activeUser,
        });
    };

    // ─────────────────────────────────────────────────────────
    // SCREEN 2: Student Attendance Detail View
    // ─────────────────────────────────────────────────────────
    if (selectedStudent) {
        const isShortAttendance = (selectedStudent.Percentage || 0) < 75;
        const totalLectures = (selectedStudent.Attendance || []).length;
        const attendedLectures = (selectedStudent.Attendance || []).filter((a) => a.Status === "Present").length;
        const studentSec = selectedStudent.SectionName || selectedStudent.SecName || section;

        return (
            <SafeAreaView style={styles.container}>
                <StatusBar backgroundColor={GREEN_HEADER} barStyle="light-content" translucent={true} />
                <BIITTopHeader />

                {/* Sub-Header Dark Green Container */}
                <View style={styles.subHeaderCardDetail}>
                    <View style={styles.detailHeaderRow}>
                        <TouchableOpacity
                            style={styles.backBtnTouch}
                            onPress={() => setSelectedStudent(null)}
                            activeOpacity={0.7}
                            hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                        >
                            <Ionicons name="arrow-back" size={24} color={WHITE} />
                        </TouchableOpacity>

                        <View style={{ flex: 1, marginLeft: 10 }}>
                            <Text style={styles.detailTitle}>Student Attendance Detail</Text>
                            <Text style={styles.detailSubtitle} numberOfLines={1}>
                                {subject} · {studentSec}
                            </Text>
                        </View>

                        <TouchableOpacity
                            style={styles.exportStudentBtn}
                            onPress={handleExportStudentReport}
                            activeOpacity={0.8}
                        >
                            <MaterialCommunityIcons name="file-excel" size={15} color={WHITE} style={{ marginRight: 4 }} />
                            <Text style={styles.exportStudentBtnText}>Export</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Detail Content Body */}
                <View style={styles.detailBodyContainer}>
                    <View style={styles.studentInfoCard}>
                        <View style={styles.infoLeft}>
                            <View style={styles.infoRow}>
                                <Text style={styles.infoLabel}>Name</Text>
                                <Text style={styles.infoValue}>{selectedStudent.Name}</Text>
                            </View>
                            <View style={[styles.infoRow, { marginTop: 4 }]}>
                                <Text style={styles.infoLabel}>Roll No.</Text>
                                <Text style={styles.infoValueBold}>{selectedStudent.RollNo}</Text>
                            </View>
                            <View style={[styles.infoRow, { marginTop: 4 }]}>
                                <Text style={styles.infoLabel}>Section</Text>
                                <View style={styles.secMiniBadge}>
                                    <Text style={styles.secMiniBadgeText}>{studentSec}</Text>
                                </View>
                            </View>
                            <View style={[styles.infoRow, { marginTop: 4 }]}>
                                <Text style={styles.infoLabel}>Classes</Text>
                                <Text style={styles.infoLecturesHeld}>
                                    {attendedLectures} Attended / {totalLectures} Held
                                </Text>
                            </View>
                        </View>

                        <View style={[styles.percentPillBox, isShortAttendance && styles.percentPillBoxAlert]}>
                            <Text style={[styles.percentPillValue, isShortAttendance && styles.percentPillValueAlert]}>
                                {selectedStudent.Percentage !== undefined ? `${selectedStudent.Percentage}%` : "0%"}
                            </Text>
                            <Text style={[styles.percentPillSub, isShortAttendance && styles.percentPillSubAlert]}>
                                Attendance
                            </Text>
                        </View>
                    </View>

                    {isShortAttendance && (
                        <View style={styles.shortAttendanceAlertCard}>
                            <MaterialIcons name="warning" size={18} color="#dc2626" style={{ marginRight: 8 }} />
                            <View style={{ flex: 1 }}>
                                <Text style={styles.alertCardTitle}>Short Attendance Warning (&lt; 75%)</Text>
                                <Text style={styles.alertCardDesc}>
                                    Attendance is currently below the 75% university eligibility requirement.
                                </Text>
                            </View>
                        </View>
                    )}

                    {/* Attendance History Table Card */}
                    <View style={styles.tableCard}>
                        <View style={styles.tableHeaderRow}>
                            <Text style={[styles.thText, { flex: 1.1, textAlign: "center" }]}>Week</Text>
                            <Text style={[styles.thText, { flex: 2.3 }]}>Date & Slot</Text>
                            <Text style={[styles.thText, { flex: 1.0, textAlign: "center" }]}>Day</Text>
                            <Text style={[styles.thText, { flex: 1.0, textAlign: "center" }]}>Proof</Text>
                            <Text style={[styles.thText, { flex: 1.4, textAlign: "center" }]}>Status</Text>
                        </View>

                        {(!selectedStudent.Attendance || selectedStudent.Attendance.length === 0) ? (
                            <View style={{ alignItems: "center", paddingVertical: 40, paddingHorizontal: 20 }}>
                                <MaterialCommunityIcons name="calendar-blank-outline" size={44} color={GRAY_TEXT} />
                                <Text style={{ fontSize: 14, color: GRAY_TEXT, fontWeight: "600", marginTop: 10 }}>
                                    No Attendance Recorded Yet
                                </Text>
                            </View>
                        ) : (
                            <FlatList
                                data={selectedStudent.Attendance}
                                keyExtractor={(item, index) => String(item.AttId || index)}
                                showsVerticalScrollIndicator={false}
                                contentContainerStyle={{ paddingBottom: 20 }}
                                renderItem={({ item, index }) => {
                                    const isPresent = item.Status === "Present";
                                    const wk = item.WeekNo || calculateWeekFromDate(item.Date);
                                    const lec = item.LectureNo || (index + 1);
                                    const timeStr = item.TimeSlot || (selectedSlot?.time_slot || "3:00 - 4:00");
                                    const isLocked = isAttendanceLocked(item.Date);

                                    return (
                                        <View style={styles.trRow}>
                                            <View style={{ flex: 1.2, alignItems: "center" }}>
                                                <View style={styles.weekBadgeMini}>
                                                    <Text style={styles.weekBadgeMiniText}>
                                                        Wk {wk}
                                                    </Text>
                                                </View>
                                                <Text style={styles.lectureBadgeMiniSub}>Lec {lec}</Text>
                                            </View>

                                            <View style={{ flex: 2.3 }}>
                                                <Text style={styles.trDateText}>{formatDateStr(item.Date)}</Text>
                                                <View style={{ flexDirection: "row", alignItems: "center", marginTop: 2 }}>
                                                    <MaterialCommunityIcons name="clock-outline" size={11} color={GREEN_MID} />
                                                    <Text style={styles.trTimeSlotText}> {timeStr}</Text>
                                                </View>
                                            </View>

                                            <Text style={[styles.trDayText, { flex: 1.0, textAlign: "center" }]}>
                                                {formatDayStr(item.Date, item.Day)}
                                            </Text>

                                            <View style={{ flex: 1.0, alignItems: "center" }}>
                                                <TouchableOpacity
                                                    style={styles.imageIconBtn}
                                                    onPress={() => handleOpenProofImage(item)}
                                                    activeOpacity={0.7}
                                                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                                >
                                                    <MaterialCommunityIcons
                                                        name={item.PictureProof ? "image-check" : "image-outline"}
                                                        size={18}
                                                        color={item.PictureProof ? "#059669" : GREEN_TEXT}
                                                    />
                                                </TouchableOpacity>
                                            </View>

                                            <View style={{ flex: 1.4, alignItems: "center" }}>
                                                <TouchableOpacity
                                                    style={[
                                                        styles.statusPillBtn,
                                                        isPresent ? styles.statusPillPresent : styles.statusPillAbsent,
                                                        isLocked && { opacity: 0.8 },
                                                    ]}
                                                    onPress={() => handleToggleAttendanceStatus(item)}
                                                    activeOpacity={0.7}
                                                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                                >
                                                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center" }}>
                                                        <Text
                                                            style={[
                                                                styles.statusPillText,
                                                                isPresent ? styles.statusTextPresent : styles.statusTextAbsent,
                                                            ]}
                                                        >
                                                            {isPresent ? "P" : "A"}
                                                        </Text>
                                                        {isLocked && (
                                                            <MaterialCommunityIcons
                                                                name="lock"
                                                                size={11}
                                                                color={isPresent ? "#047857" : "#b91c1c"}
                                                                style={{ marginLeft: 3 }}
                                                            />
                                                        )}
                                                    </View>
                                                </TouchableOpacity>
                                            </View>
                                        </View>
                                    );
                                }}
                            />
                        )}
                    </View>
                </View>

                {/* Proof Image View Modal */}
                <Modal
                    visible={imageModalVisible}
                    transparent={true}
                    animationType="fade"
                    onRequestClose={() => setImageModalVisible(false)}
                >
                    <View style={styles.modalOverlay}>
                        <View style={styles.modalContentCard}>
                            <View style={styles.modalHeaderRow}>
                                <Text style={styles.modalHeaderTitle}>
                                    📷 Class Attendance Proof {proofImageUrls.length > 1 ? `(${activeProofIndex + 1}/${proofImageUrls.length})` : ""}
                                </Text>
                                <TouchableOpacity onPress={() => setImageModalVisible(false)} hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}>
                                    <Ionicons name="close" size={24} color={BLACK_TEXT} />
                                </TouchableOpacity>
                            </View>

                            {fetchingImage ? (
                                <ActivityIndicator size="large" color={GREEN_HEADER} style={{ marginVertical: 30 }} />
                            ) : proofImageUrls.length > 0 ? (
                                <View style={{ alignItems: "center" }}>
                                    <Image source={{ uri: proofImageUrls[activeProofIndex] }} style={styles.fullProofImage} resizeMode="contain" />
                                    {proofImageUrls.length > 1 && (
                                        <View style={styles.proofPaginationRow}>
                                            <TouchableOpacity
                                                style={[styles.proofNavBtn, activeProofIndex === 0 && styles.proofNavBtnDisabled]}
                                                disabled={activeProofIndex === 0}
                                                onPress={() => setActiveProofIndex(i => Math.max(0, i - 1))}
                                            >
                                                <Ionicons name="chevron-back" size={16} color={activeProofIndex === 0 ? "#9ca3af" : WHITE} />
                                                <Text style={[styles.proofNavBtnText, activeProofIndex === 0 && { color: "#9ca3af" }]}>Prev</Text>
                                            </TouchableOpacity>

                                            <Text style={styles.proofPaginationText}>
                                                Photo {activeProofIndex + 1} of {proofImageUrls.length}
                                            </Text>

                                            <TouchableOpacity
                                                style={[styles.proofNavBtn, activeProofIndex === proofImageUrls.length - 1 && styles.proofNavBtnDisabled]}
                                                disabled={activeProofIndex === proofImageUrls.length - 1}
                                                onPress={() => setActiveProofIndex(i => Math.min(proofImageUrls.length - 1, i + 1))}
                                            >
                                                <Text style={[styles.proofNavBtnText, activeProofIndex === proofImageUrls.length - 1 && { color: "#9ca3af" }]}>Next</Text>
                                                <Ionicons name="chevron-forward" size={16} color={activeProofIndex === proofImageUrls.length - 1 ? "#9ca3af" : WHITE} />
                                            </TouchableOpacity>
                                        </View>
                                    )}
                                </View>
                            ) : (
                                <Text style={styles.noImageText}>No image preview available</Text>
                            )}

                            <TouchableOpacity style={styles.modalDoneBtn} onPress={() => setImageModalVisible(false)}>
                                <Text style={styles.modalDoneBtnText}>Close</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>
        </SafeAreaView>
        );
    }

    // ─────────────────────────────────────────────────────────
    // SCREEN 1: Redesigned Clean Attendance Screen
    // ─────────────────────────────────────────────────────────
    return (
        <SafeAreaView style={styles.container}>
            <StatusBar backgroundColor={GREEN_HEADER} barStyle="light-content" translucent={true} />
            <BIITTopHeader />

            {/* Sub-Header Container (Compact, ~22% screen height) */}
            <View style={[styles.subHeaderCard, { zIndex: 1000 }]}>
                {(weekDropdownOpen || slotDropdownOpen || sectionDropdownOpen) && (
                    <TouchableWithoutFeedback onPress={closeAllDropdowns}>
                        <View style={styles.dropdownBackdrop} />
                    </TouchableWithoutFeedback>
                )}

                {/* Row 1: Back Button & Combined Section Pill */}
                <View style={styles.topNavRow}>
                    <TouchableOpacity
                        style={styles.backBtnPill}
                        onPress={() => {
                            if (navigation.canGoBack()) {
                                navigation.goBack();
                            } else {
                                navigation.navigate("TeacherMainScreen", activeUser ? { user: activeUser } : undefined);
                            }
                        }}
                        activeOpacity={0.7}
                    >
                        <Ionicons name="arrow-back" size={18} color={WHITE} style={{ marginRight: 4 }} />
                        <Text style={styles.backBtnPillText}>Back</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.blockchainBtnPill}
                        onPress={openBlockchainLedger}
                        activeOpacity={0.8}
                    >
                        <MaterialCommunityIcons name="cube-outline" size={14} color="#fff" style={{ marginRight: 4 }} />
                        <Text style={styles.blockchainBtnPillText}>Blocks</Text>
                    </TouchableOpacity>

                    {isCombineTeachers && (
                        <View style={[styles.sectionHeaderPill, { backgroundColor: "#065f46", borderColor: "#34d399", borderWidth: 1, marginLeft: 6 }]}>
                            <Ionicons name="person-circle-outline" size={13} color="#a7f3d0" style={{ marginRight: 4 }} />
                            <Text style={styles.sectionHeaderPillText} numberOfLines={1}>
                                {myRole === "Senior Teacher"
                                    ? `${juniorTeacher || coTeacherName || "Junior"} (Junior Lecturer)`
                                    : `${seniorTeacher || coTeacherName || "Senior"} (Senior Teacher)`}
                            </Text>
                        </View>
                    )}
                </View>

                {/* Course Name */}
                <Text style={styles.courseHeaderTitle} numberOfLines={1}>
                    {subject}
                </Text>

                {/* Row 2: Two Clean Dropdowns (Week Selector + Lecture Selector) */}
                <View style={styles.selectorsRow}>
                    {/* Dropdown 1: Week Selector */}
                    <TouchableOpacity
                        style={[styles.dropdownSelectBox, { marginRight: 6 }, weekDropdownOpen && styles.dropdownSelectBoxActive]}
                        onPress={toggleWeekDropdown}
                        activeOpacity={0.8}
                    >
                        <MaterialCommunityIcons name="calendar-clock" size={15} color="#34d399" style={{ marginRight: 6 }} />
                        <View style={{ flex: 1 }}>
                            <Text style={styles.dropdownBoxLabel}>SEMESTER WEEK</Text>
                            <Text style={styles.dropdownBoxValue} numberOfLines={1}>
                                {selectedWeekNo ? `Week ${selectedWeekNo}` : "All 16 Weeks"}
                            </Text>
                        </View>
                        <Ionicons name={weekDropdownOpen ? "chevron-up" : "chevron-down"} size={14} color="#a7f3d0" />
                    </TouchableOpacity>

                    {/* Dropdown 2: Lecture / Slot Selector */}
                    <TouchableOpacity
                        style={[styles.dropdownSelectBox, { marginLeft: 6 }, slotDropdownOpen && styles.dropdownSelectBoxActive]}
                        onPress={toggleSlotDropdown}
                        activeOpacity={0.8}
                    >
                        <MaterialCommunityIcons name="clock-outline" size={15} color="#34d399" style={{ marginRight: 6 }} />
                        <View style={{ flex: 1 }}>
                            <Text style={styles.dropdownBoxLabel}>LECTURE SLOT</Text>
                            <Text style={styles.dropdownBoxValue} numberOfLines={1}>
                                {selectedSlot
                                    ? `${selectedSlot.day?.substring(0, 3)} ${selectedSlot.slot_label || (selectedSlot.slot_type === "Lab" ? "Lab" : (selectedSlot.time_slot && selectedSlot.time_slot !== "Regular Class" ? selectedSlot.time_slot : "Lecture 1"))}`
                                    : (activeWeekSlots.length > 0 ? "Select Slot" : "No Lectures")}
                            </Text>
                        </View>
                        <Ionicons name={slotDropdownOpen ? "chevron-up" : "chevron-down"} size={14} color="#a7f3d0" />
                    </TouchableOpacity>
                </View>

                {/* Week Dropdown List (Proper Dropdown, No Popup Modal) */}
                {weekDropdownOpen && (
                    <View style={styles.floatingDropdownCard}>
                        <View style={styles.dropdownHeaderRow}>
                            <Text style={styles.dropdownHeaderTitle}>Select Semester Week (1 - 16)</Text>
                            <TouchableOpacity onPress={() => setWeekDropdownOpen(false)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                                <Ionicons name="close-circle" size={20} color="#6b7280" />
                            </TouchableOpacity>
                        </View>

                        <ScrollView style={{ maxHeight: 260 }} showsVerticalScrollIndicator={true} nestedScrollEnabled={true}>
                            {/* Option 0: All Weeks Overview */}
                            <TouchableOpacity
                                style={[styles.dropdownItemRow, selectedWeekNo === null && styles.dropdownItemRowSelected]}
                                onPress={() => {
                                    setSelectedWeekNo(null);
                                    setSelectedSlot(null);
                                    setWeekDropdownOpen(false);
                                }}
                                activeOpacity={0.7}
                            >
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.dropdownItemText, selectedWeekNo === null && styles.dropdownItemTextSelected]}>
                                        🌐 All 16 Weeks
                                    </Text>
                                    <Text style={styles.dropdownItemSubText}>Semester Overview & Full Summary</Text>
                                </View>
                                {selectedWeekNo === null && <Ionicons name="checkmark-circle" size={18} color="#059669" />}
                            </TouchableOpacity>

                            <View style={styles.dropdownDividerLine} />

                            {allWeeks.map((w) => {
                                const isSel = selectedWeekNo === w.week_no;
                                const classesCount = w.classes_held || (w.slots ? w.slots.length : 0);

                                return (
                                    <TouchableOpacity
                                        key={w.week_no}
                                        style={[styles.dropdownItemRow, isSel && styles.dropdownItemRowSelected]}
                                        onPress={() => {
                                            setSelectedWeekNo(w.week_no);
                                            setWeekDropdownOpen(false);
                                        }}
                                        activeOpacity={0.7}
                                    >
                                        <View style={{ flex: 1 }}>
                                            <View style={{ flexDirection: "row", alignItems: "center" }}>
                                                <Text style={[styles.dropdownItemText, isSel && styles.dropdownItemTextSelected]}>
                                                    {w.label}
                                                </Text>
                                                {w.is_current && (
                                                    <View style={styles.currentWeekTag}>
                                                        <Text style={styles.currentWeekTagText}>NOW</Text>
                                                    </View>
                                                )}
                                            </View>
                                            <Text style={styles.dropdownItemSubText}>
                                                {w.date_range} • {classesCount} {classesCount === 1 ? "lecture" : "lectures"}
                                            </Text>
                                        </View>
                                        {isSel && <Ionicons name="checkmark-circle" size={18} color="#059669" />}
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    </View>
                )}

                {/* Slot Dropdown List (Proper Dropdown, No Popup Modal) */}
                {slotDropdownOpen && (
                    <View style={styles.floatingDropdownCard}>
                        <View style={styles.dropdownHeaderRow}>
                            <Text style={styles.dropdownHeaderTitle}>
                                Select Lecture Slot {selectedWeekNo ? `(Week ${selectedWeekNo})` : ""}
                            </Text>
                            <TouchableOpacity onPress={() => setSlotDropdownOpen(false)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                                <Ionicons name="close-circle" size={20} color="#6b7280" />
                            </TouchableOpacity>
                        </View>

                        <ScrollView style={{ maxHeight: 240 }} showsVerticalScrollIndicator={true} nestedScrollEnabled={true}>
                            {activeWeekSlots.length === 0 ? (
                                <View style={{ paddingVertical: 20, alignItems: "center" }}>
                                    <MaterialCommunityIcons name="clock-alert-outline" size={32} color={GRAY_TEXT} />
                                    <Text style={{ fontSize: 13, color: GRAY_TEXT, fontWeight: "600", marginTop: 6 }}>
                                        No lectures recorded for Week {selectedWeekNo || 1}
                                    </Text>
                                    <TouchableOpacity
                                        style={styles.dropdownActionBtn}
                                        onPress={() => {
                                            setSlotDropdownOpen(false);
                                            handleMarkAttendanceDirectly();
                                        }}
                                    >
                                        <Text style={styles.dropdownActionBtnText}>➕ Mark Attendance for this Week</Text>
                                    </TouchableOpacity>
                                </View>
                            ) : (
                                activeWeekSlots.map((slot, sIdx) => {
                                    const isChosen =
                                        selectedSlot &&
                                        selectedSlot.date === slot.date &&
                                        (String(selectedSlot.timetable_id) === String(slot.timetable_id) ||
                                         ((selectedSlot.time_slot || selectedSlot.time || "").replace(/\s+/g, "").toLowerCase() ===
                                          (slot.time_slot || slot.time || "").replace(/\s+/g, "").toLowerCase()));

                                    return (
                                        <TouchableOpacity
                                            key={sIdx}
                                            style={[styles.dropdownItemRow, isChosen && styles.dropdownItemRowSelected]}
                                            onPress={() => {
                                                setSelectedSlot(slot);
                                                setSlotDropdownOpen(false);
                                            }}
                                            activeOpacity={0.7}
                                        >
                                            <View style={{ flex: 1 }}>
                                                <View style={{ flexDirection: "row", alignItems: "center" }}>
                                                    <MaterialCommunityIcons 
                                                        name={slot.slot_type === "Lab" ? "flask-outline" : (slot.is_marked !== false ? "check-circle" : "clock-outline")} 
                                                        size={15} 
                                                        color={slot.is_marked !== false ? "#059669" : "#d97706"} 
                                                        style={{ marginRight: 6 }} 
                                                    />
                                                    <Text style={[styles.dropdownItemText, isChosen && styles.dropdownItemTextSelected]}>
                                                        {slot.slot_label || (slot.slot_type === "Lab" ? "Lab" : "Lecture")} ({slot.time_slot || slot.time})
                                                    </Text>
                                                    {slot.venue ? (
                                                        <View style={{ backgroundColor: '#ecfdf5', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, marginLeft: 6 }}>
                                                            <Text style={{ fontSize: 10, color: '#047857', fontWeight: 'bold' }}>{slot.venue}</Text>
                                                        </View>
                                                    ) : null}
                                                </View>
                                                <Text style={styles.dropdownItemSubText}>
                                                    {slot.day}, {formatDateShort(slot.date)} • {slot.is_marked !== false ? `${slot.present_count || 0} Present / ${slot.absent_count || 0} Absent` : "Not Recorded Yet"}
                                                </Text>
                                            </View>
                                            {isChosen && <Ionicons name="checkmark-circle" size={18} color="#059669" />}
                                        </TouchableOpacity>
                                    );
                                })
                            )}
                        </ScrollView>
                    </View>
                )}

                {/* Row 3: Section Filter Dropdown & Actions Strip */}
                <View style={styles.statsActionStrip}>
                    {availableSections.length > 1 ? (
                        <TouchableOpacity
                            style={[styles.sectionDropdownSelectBox, sectionDropdownOpen && styles.dropdownSelectBoxActive]}
                            onPress={toggleSectionDropdown}
                            activeOpacity={0.8}
                        >
                            <MaterialCommunityIcons name="google-classroom" size={14} color="#34d399" style={{ marginRight: 6 }} />
                            <Text style={styles.sectionDropdownText} numberOfLines={1}>
                                {selectedSectionFilter === "ALL"
                                    ? `All Sections (${students.length})`
                                    : `${selectedSectionFilter} (${filteredStudents.length})`}
                            </Text>
                            <Ionicons name={sectionDropdownOpen ? "chevron-up" : "chevron-down"} size={13} color="#a7f3d0" style={{ marginLeft: 4 }} />
                        </TouchableOpacity>
                    ) : (
                        <View style={{ flexDirection: "row", alignItems: "center", flex: 1, marginRight: 8 }}>
                            <MaterialCommunityIcons name="google-classroom" size={14} color="#a7f3d0" style={{ marginRight: 6 }} />
                            <Text style={styles.singleSecLabelText} numberOfLines={1}>
                                {sectionDisplayInfo.title} ({students.length})
                            </Text>
                        </View>
                    )}

                    <View style={styles.actionsRightWrap}>
                        <TouchableOpacity
                            style={styles.stripExportBtn}
                            onPress={handleExportSectionReport}
                            activeOpacity={0.8}
                        >
                            <MaterialCommunityIcons name="file-excel" size={14} color={WHITE} style={{ marginRight: 3 }} />
                            <Text style={styles.stripExportBtnTxt}>Export</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Section Dropdown List (In-flow right below the strip, properly contained) */}
                {sectionDropdownOpen && availableSections.length > 1 && (
                    <View style={styles.floatingDropdownCard}>
                        <View style={styles.dropdownHeaderRow}>
                            <Text style={styles.dropdownHeaderTitle}>
                                Filter Section ({availableSections.length} Sections)
                            </Text>
                            <TouchableOpacity onPress={() => setSectionDropdownOpen(false)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                                <Ionicons name="close-circle" size={18} color="#6b7280" />
                            </TouchableOpacity>
                        </View>

                        <ScrollView style={{ maxHeight: 220 }} showsVerticalScrollIndicator={true} nestedScrollEnabled={true} keyboardShouldPersistTaps="handled">
                            <TouchableOpacity
                                style={[styles.dropdownItemRow, selectedSectionFilter === "ALL" && styles.dropdownItemRowSelected]}
                                onPress={() => {
                                    setSelectedSectionFilter("ALL");
                                    setSectionDropdownOpen(false);
                                }}
                                activeOpacity={0.7}
                            >
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.dropdownItemText, selectedSectionFilter === "ALL" && styles.dropdownItemTextSelected]}>
                                        All Combined ({students.length} Students)
                                    </Text>
                                    <Text style={styles.dropdownItemSubText}>Show all enrolled students together</Text>
                                </View>
                                {selectedSectionFilter === "ALL" && <Ionicons name="checkmark-circle" size={18} color="#059669" />}
                            </TouchableOpacity>

                            <View style={styles.dropdownDividerLine} />

                            {availableSections.map((secName, idx) => {
                                const count = students.filter(s => (s.SectionName || s.SecName || "").trim().toLowerCase() === secName.toLowerCase()).length;
                                const isSel = selectedSectionFilter.toLowerCase() === secName.toLowerCase();
                                return (
                                    <TouchableOpacity
                                        key={idx}
                                        style={[styles.dropdownItemRow, isSel && styles.dropdownItemRowSelected]}
                                        onPress={() => {
                                            setSelectedSectionFilter(secName);
                                            setSectionDropdownOpen(false);
                                        }}
                                        activeOpacity={0.7}
                                    >
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.dropdownItemText, isSel && styles.dropdownItemTextSelected]}>
                                                Section {secName}
                                            </Text>
                                            <Text style={styles.dropdownItemSubText}>
                                                {count} {count === 1 ? "student" : "students"} enrolled
                                            </Text>
                                        </View>
                                        {isSel && <Ionicons name="checkmark-circle" size={18} color="#059669" />}
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    </View>
                )}

                {/* Row 5: Search Input Box */}
                <View style={styles.searchBox}>
                    <Ionicons name="search" size={18} color={GRAY_TEXT} style={{ marginRight: 8 }} />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search student by name or roll number..."
                        placeholderTextColor="#9ca3af"
                        value={searchText}
                        onChangeText={setSearchText}
                    />
                    {searchText.length > 0 && (
                        <TouchableOpacity onPress={() => setSearchText("")} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                            <Ionicons name="close-circle" size={18} color={GRAY_TEXT} />
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            {/* 3. Student List Table Area (Takes up 75% screen) */}
            <View style={styles.listContainer}>
                {selectedSlot && selectedSlot.is_marked === false && (
                    <View style={styles.pendingSlotBanner}>
                        <View style={{ flex: 1, marginRight: 8 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                <MaterialCommunityIcons name="clock-alert-outline" size={15} color="#d97706" style={{ marginRight: 4 }} />
                                <Text style={styles.pendingSlotBannerTitle}>Attendance Not Recorded Yet</Text>
                            </View>
                            <Text style={styles.pendingSlotBannerSub}>
                                {selectedSlot.slot_label || "Slot"} ({selectedSlot.time_slot}) • {selectedSlot.venue || "Room N/A"}
                            </Text>
                        </View>
                        <TouchableOpacity
                            style={styles.pendingSlotMarkBtn}
                            onPress={handleMarkAttendanceDirectly}
                            activeOpacity={0.8}
                        >
                            <Text style={styles.pendingSlotMarkBtnText}>Mark Attendance</Text>
                        </TouchableOpacity>
                    </View>
                )}

                <View style={styles.tableHeaderBar}>
                    <Text style={styles.thLabelLeft}>Student Name & Reg No</Text>
                    <Text style={styles.thLabelRight}>Attendance %</Text>
                </View>

                {loading ? (
                    <ActivityIndicator size="large" color={GREEN_HEADER} style={{ marginTop: 40 }} />
                ) : (
                    <FlatList
                        data={filteredStudents}
                        keyExtractor={(item, idx) => String(item.StudentId || idx)}
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={{ paddingBottom: 30 }}
                        ListEmptyComponent={
                            <View style={{ alignItems: "center", paddingVertical: 50 }}>
                                <MaterialCommunityIcons name="account-group-outline" size={48} color={GRAY_TEXT} />
                                <Text style={{ fontSize: 14, color: GRAY_TEXT, fontWeight: "600", marginTop: 12 }}>
                                    No Students Found
                                </Text>
                                <Text style={{ fontSize: 12, color: GRAY_TEXT, marginTop: 4, textAlign: "center", paddingHorizontal: 20 }}>
                                    {selectedSectionFilter !== "ALL"
                                        ? `No students enrolled in section ${selectedSectionFilter}.`
                                        : "No students enrolled in this course."}
                                </Text>
                            </View>
                        }
                        renderItem={({ item, index }) => {
                            const totalClasses = (item.Attendance || []).length;
                            const attendedClasses = (item.Attendance || []).filter((a) => a.Status === "Present").length;
                            const calculatedPerc = totalClasses > 0 ? Math.round((attendedClasses / totalClasses) * 100) : 0;
                            const displayPerc = item.Percentage !== undefined && item.Percentage !== null
                                ? Math.round(item.Percentage)
                                : calculatedPerc;
                            const isShort = displayPerc < 75;
                            const stSec = item.SectionName || item.SecName || "";

                            // Show section divider when All Sections is selected and section changes
                            const prevSec = index > 0 ? (filteredStudents[index - 1].SectionName || filteredStudents[index - 1].SecName || "") : null;
                            const showSectionHeader = selectedSectionFilter === "ALL" && availableSections.length > 1 && stSec && stSec !== prevSec;

                            return (
                                <View>
                                    {showSectionHeader && (
                                        <View style={styles.sectionDividerHeader}>
                                            <MaterialCommunityIcons name="folder-outline" size={14} color="#166534" style={{ marginRight: 6 }} />
                                            <Text style={styles.sectionDividerHeaderText}>
                                                Section: {stSec}
                                            </Text>
                                        </View>
                                    )}

                                    <TouchableOpacity
                                        style={styles.studentItemRow}
                                        onPress={() => setSelectedStudent(item)}
                                        activeOpacity={0.7}
                                    >
                                        <View style={{ flex: 1, marginRight: 10 }}>
                                            <Text style={styles.itemStudentName}>{item.Name}</Text>
                                            <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", marginTop: 2 }}>
                                                <Text style={styles.itemStudentRoll}>{item.RollNo}</Text>
                                                {stSec ? (
                                                    <View style={styles.studentSecTag}>
                                                        <Text style={styles.studentSecTagText}>{stSec}</Text>
                                                    </View>
                                                ) : null}
                                                {isShort && (
                                                    <View style={styles.shortMiniPill}>
                                                        <Text style={styles.shortMiniPillText}>&lt;75%</Text>
                                                    </View>
                                                )}
                                            </View>
                                        </View>

                                        {/* Right: Student Attendance Percentage Badge */}
                                        <View style={styles.itemRightGroup}>
                                            <View style={[styles.percBadgePill, isShort && styles.percBadgePillAlert]}>
                                                <Text style={[styles.percBadgeText, isShort && styles.percBadgeTextAlert]}>
                                                    {`${displayPerc}%`}
                                                </Text>
                                            </View>

                                            <Ionicons
                                                name="chevron-forward"
                                                size={18}
                                                color={GRAY_TEXT}
                                                style={{ marginLeft: 8 }}
                                            />
                                        </View>
                                    </TouchableOpacity>
                                </View>
                            );
                        }}
                    />
                )}
            </View>

            {/* Proof Image View Modal (Supports Multiple Photos) */}
            <Modal
                visible={imageModalVisible}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setImageModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContentCard}>
                        <View style={styles.modalHeaderRow}>
                            <Text style={styles.modalHeaderTitle}>
                                📷 Class Attendance Proof {proofImageUrls.length > 1 ? `(${activeProofIndex + 1}/${proofImageUrls.length})` : ""}
                            </Text>
                            <TouchableOpacity onPress={() => setImageModalVisible(false)} hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}>
                                <Ionicons name="close" size={24} color={BLACK_TEXT} />
                            </TouchableOpacity>
                        </View>

                        {fetchingImage ? (
                            <ActivityIndicator size="large" color={GREEN_HEADER} style={{ marginVertical: 30 }} />
                        ) : proofImageUrls.length > 0 ? (
                            <View style={{ alignItems: "center" }}>
                                <Image source={{ uri: proofImageUrls[activeProofIndex] }} style={styles.fullProofImage} resizeMode="contain" />
                                {proofImageUrls.length > 1 && (
                                    <View style={styles.proofPaginationRow}>
                                        <TouchableOpacity
                                            style={[styles.proofNavBtn, activeProofIndex === 0 && styles.proofNavBtnDisabled]}
                                            disabled={activeProofIndex === 0}
                                            onPress={() => setActiveProofIndex(i => Math.max(0, i - 1))}
                                        >
                                            <Ionicons name="chevron-back" size={16} color={activeProofIndex === 0 ? "#9ca3af" : WHITE} />
                                            <Text style={[styles.proofNavBtnText, activeProofIndex === 0 && { color: "#9ca3af" }]}>Prev</Text>
                                        </TouchableOpacity>

                                        <Text style={styles.proofPaginationText}>
                                            Photo {activeProofIndex + 1} of {proofImageUrls.length}
                                        </Text>

                                        <TouchableOpacity
                                            style={[styles.proofNavBtn, activeProofIndex === proofImageUrls.length - 1 && styles.proofNavBtnDisabled]}
                                            disabled={activeProofIndex === proofImageUrls.length - 1}
                                            onPress={() => setActiveProofIndex(i => Math.min(proofImageUrls.length - 1, i + 1))}
                                        >
                                            <Text style={[styles.proofNavBtnText, activeProofIndex === proofImageUrls.length - 1 && { color: "#9ca3af" }]}>Next</Text>
                                            <Ionicons name="chevron-forward" size={16} color={activeProofIndex === proofImageUrls.length - 1 ? "#9ca3af" : WHITE} />
                                        </TouchableOpacity>
                                    </View>
                                )}
                            </View>
                        ) : (
                            <Text style={styles.noImageText}>No image preview available</Text>
                        )}

                        <TouchableOpacity style={styles.modalDoneBtn} onPress={() => setImageModalVisible(false)}>
                            <Text style={styles.modalDoneBtnText}>Close</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
            {/* ── BLOCKCHAIN LEDGER & VERIFY MODAL ── */}
            <Modal visible={blockchainModalOpen} transparent animationType="slide">
                <View style={styles.bcModalOverlay}>
                    <View style={styles.bcModalContainer}>
                        <View style={styles.bcModalHeader}>
                            <View style={{ flexDirection: "row", alignItems: "center", flex: 1 }}>
                                <MaterialCommunityIcons name="cube-scan" size={22} color="#176734" style={{ marginRight: 8 }} />
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.bcModalTitle}>Attendance Blockchain</Text>
                                    <Text style={styles.bcModalSub}>
                                        {blockchainData?.online
                                            ? `Node: ${blockchainData.nodeName || "Local"} • ${blockchainData.length || 0} Blocks`
                                            : "Distributed P2P Ledger"}
                                    </Text>
                                </View>
                            </View>
                            <TouchableOpacity onPress={() => setBlockchainModalOpen(false)}>
                                <Ionicons name="close" size={22} color="#6b7280" />
                            </TouchableOpacity>
                        </View>

                        <View style={{ flexDirection: "row", gap: 8, marginBottom: 10 }}>
                            <TouchableOpacity
                                style={styles.bcVerifyBtn}
                                onPress={handleVerifyChain}
                                disabled={verifyingChain}
                            >
                                {verifyingChain ? (
                                    <ActivityIndicator color={WHITE} size="small" />
                                ) : (
                                    <>
                                        <Ionicons name="shield-checkmark-outline" size={16} color={WHITE} style={{ marginRight: 6 }} />
                                        <Text style={styles.bcVerifyBtnText}>Verify Chain & Peers</Text>
                                    </>
                                )}
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.bcRefreshBtn} onPress={openBlockchainLedger}>
                                <Ionicons name="refresh" size={18} color="#176734" />
                            </TouchableOpacity>
                        </View>

                        {blockchainVerify && (
                            <View style={[
                                styles.bcStatusBanner,
                                blockchainVerify.valid ? styles.bcStatusValid : styles.bcStatusInvalid
                            ]}>
                                <Text style={[
                                    styles.bcStatusText,
                                    { color: blockchainVerify.valid ? "#166534" : "#991b1b" }
                                ]}>
                                    {blockchainVerify.valid ? "✅ Chain Intact: " : "❌ Tampering / Offline: "}
                                    {blockchainVerify.reason}
                                </Text>
                                {Array.isArray(blockchainVerify.peerResults) && blockchainVerify.peerResults.length > 0 && (
                                    <Text style={{ fontSize: 11, color: "#374151", marginTop: 3 }}>
                                        Peers Synced: {blockchainVerify.peerResults.filter((p) => p.online && p.matchesLocal).length}/{blockchainVerify.peerResults.length} online & matching
                                    </Text>
                                )}
                            </View>
                        )}

                        <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={true}>
                            {blockchainLoading ? (
                                <ActivityIndicator color="#176734" style={{ marginVertical: 24 }} />
                            ) : !blockchainData?.online ? (
                                <View style={{ padding: 20, alignItems: "center" }}>
                                    <MaterialCommunityIcons name="server-off" size={36} color="#9ca3af" />
                                    <Text style={{ marginTop: 8, fontSize: 13, color: "#6b7280", textAlign: "center" }}>
                                        {blockchainData?.message || "Blockchain node is offline."}
                                    </Text>
                                </View>
                            ) : (
                                [...(blockchainData.chain || [])].reverse().map((blk) => (
                                    <View key={blk.index} style={styles.bcBlockCard}>
                                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                                            <View style={styles.bcIndexBadge}>
                                                <Text style={styles.bcIndexBadgeText}>Block #{blk.index}</Text>
                                            </View>
                                            <Text style={{ fontSize: 11, color: "#6b7280" }}>
                                                {String(blk.timestamp || "").replace("T", " ").slice(0, 19)}
                                            </Text>
                                        </View>
                                        <Text style={styles.bcHashText} numberOfLines={1}>Hash: {blk.hash}</Text>
                                        <Text style={styles.bcHashText} numberOfLines={1}>Prev: {blk.previousHash}</Text>
                                        <View style={styles.bcDataBox}>
                                            <Text style={styles.bcDataText}>
                                                Action: {blk.data?.action || "TX"}
                                                {blk.data?.date ? ` • Date: ${blk.data.date}` : ""}
                                                {blk.data?.secId ? ` • SecId: ${blk.data.secId}` : ""}
                                                {blk.data?.attId ? ` • AttId: ${blk.data.attId}` : ""}
                                                {blk.data?.newStatus ? ` (${blk.data.oldStatus} → ${blk.data.newStatus})` : ""}
                                            </Text>
                                            {Array.isArray(blk.data?.records) && blk.data.records.length > 0 && (
                                                <Text style={{ fontSize: 11, color: "#4b5563", marginTop: 2 }} numberOfLines={2}>
                                                    Records ({blk.data.records.length}): {blk.data.records.slice(0, 4).join(", ")}
                                                    {blk.data.records.length > 4 ? "..." : ""}
                                                </Text>
                                            )}
                                        </View>
                                    </View>
                                ))
                            )}
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
};

// ── Styles ──
const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: GREEN_HEADER,
    },

    // ── BIIT Top Header ──
    biitHeader: {
        backgroundColor: GREEN_HEADER,
        paddingTop: STATUSBAR_HEIGHT,
        paddingBottom: 10,
        paddingHorizontal: 16,
    },
    logoWrapper: {
        flexDirection: "row",
        alignItems: "center",
    },
    logo: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: WHITE,
    },
    headerTextContainer: {
        marginLeft: 10,
    },
    instituteName: {
        color: WHITE,
        fontSize: 13,
        fontWeight: "bold",
    },
    portalName: {
        color: "#d1fae5",
        fontSize: 11,
    },

    // ── Sub-Header Card (Compact, organized) ──
    subHeaderCard: {
        backgroundColor: GREEN_DARK,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 14,
    },
    topNavRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 4,
    },
    backBtnPill: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 4,
        paddingHorizontal: 2,
    },
    backBtnPillText: {
        color: WHITE,
        fontSize: 15,
        fontWeight: "600",
    },
    sectionHeaderPill: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "rgba(255, 255, 255, 0.15)",
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        maxWidth: 200,
    },
    sectionHeaderPillText: {
        color: "#d1fae5",
        fontSize: 12,
        fontWeight: "700",
    },
    courseHeaderTitle: {
        color: WHITE,
        fontSize: 20,
        fontWeight: "bold",
        marginBottom: 10,
    },

    // ── Selectors Row (Two Clean Dropdowns) ──
    selectorsRow: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 10,
    },
    dropdownSelectBox: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#0d5b30",
        borderRadius: 10,
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderWidth: 1,
        borderColor: "#1b7440",
    },
    dropdownBoxLabel: {
        color: "#a7f3d0",
        fontSize: 9,
        fontWeight: "800",
        letterSpacing: 0.5,
    },
    dropdownBoxValue: {
        color: WHITE,
        fontSize: 13,
        fontWeight: "bold",
        marginTop: 1,
    },

    // ── Stats & Actions Strip ──
    statsActionStrip: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: "rgba(0, 0, 0, 0.15)",
        borderRadius: 10,
        paddingHorizontal: 8,
        paddingVertical: 6,
        marginBottom: 10,
    },
    sectionDropdownSelectBox: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "rgba(255, 255, 255, 0.12)",
        paddingHorizontal: 8,
        paddingVertical: 5,
        borderRadius: 8,
        marginRight: 8,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.2)",
    },
    sectionDropdownText: {
        flex: 1,
        color: WHITE,
        fontSize: 12,
        fontWeight: "700",
    },
    singleSecLabelText: {
        color: "#d1fae5",
        fontSize: 12,
        fontWeight: "700",
    },
    actionsRightWrap: {
        flexDirection: "row",
        alignItems: "center",
    },
    stripProofBtn: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#ffffff",
        paddingHorizontal: 8,
        paddingVertical: 5,
        borderRadius: 8,
        marginRight: 6,
    },
    stripProofBtnTxt: {
        color: "#059669",
        fontSize: 11,
        fontWeight: "700",
    },
    stripEditBtn: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#059669",
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 8,
    },
    stripEditBtnTxt: {
        color: WHITE,
        fontSize: 11,
        fontWeight: "700",
    },

    // ── Slot Live Stats Strip ──
    slotLiveStatsRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: "rgba(0, 0, 0, 0.18)",
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 5,
        marginBottom: 8,
    },
    slotLiveStatsLeft: {
        flexDirection: "row",
        alignItems: "center",
    },
    statDotPresent: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: "#34d399",
        marginRight: 4,
    },
    statDotAbsent: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: "#f87171",
        marginRight: 4,
    },
    statDotText: {
        color: WHITE,
        fontSize: 12,
        fontWeight: "700",
    },
    statDotPctText: {
        color: "#a7f3d0",
        fontSize: 11,
        fontWeight: "600",
        marginLeft: 6,
    },
    slotVenueBadge: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#ecfdf5",
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
    },
    slotVenueBadgeText: {
        color: "#047857",
        fontSize: 11,
        fontWeight: "bold",
        marginLeft: 2,
    },
    slotUnmarkedPill: {
        minWidth: 46,
        height: 28,
        borderRadius: 14,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#f3f4f6",
        borderWidth: 1,
        borderColor: "#d1d5db",
    },
    slotUnmarkedText: {
        color: "#9ca3af",
        fontWeight: "bold",
        fontSize: 14,
    },

    // ── Search Box ──
    searchBox: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: WHITE,
        borderRadius: 12,
        paddingHorizontal: 12,
        height: 42,
    },
    searchInput: {
        flex: 1,
        fontSize: 13,
        color: BLACK_TEXT,
    },

    // ── Student List Area (75% Screen) ──
    listContainer: {
        flex: 1,
        backgroundColor: GRAY_BG,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        paddingHorizontal: 14,
        paddingTop: 12,
    },
    tableHeaderBar: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        backgroundColor: GRAY_HEADER,
        borderRadius: 10,
        paddingHorizontal: 14,
        paddingVertical: 8,
        marginBottom: 6,
    },
    thLabelLeft: {
        fontSize: 12,
        fontWeight: "bold",
        color: BLACK_TEXT,
    },
    thLabelRight: {
        fontSize: 12,
        fontWeight: "bold",
        color: BLACK_TEXT,
    },
    sectionDividerHeader: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#e2f2e7",
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 6,
        marginTop: 8,
        marginBottom: 2,
    },
    sectionDividerHeaderText: {
        fontSize: 11,
        fontWeight: "800",
        color: "#166534",
    },
    studentItemRow: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: WHITE,
        paddingHorizontal: 14,
        paddingVertical: 11,
        borderBottomWidth: 1,
        borderBottomColor: GRAY_BORDER,
    },
    itemStudentName: {
        fontSize: 14,
        fontWeight: "bold",
        color: BLACK_TEXT,
    },
    itemStudentRoll: {
        fontSize: 12,
        color: GRAY_TEXT,
        fontWeight: "500",
    },
    studentSecTag: {
        backgroundColor: "#f3f4f6",
        paddingHorizontal: 5,
        paddingVertical: 1,
        borderRadius: 4,
        marginLeft: 6,
        borderWidth: 1,
        borderColor: "#e5e7eb",
    },
    studentSecTagText: {
        fontSize: 10,
        fontWeight: "700",
        color: "#4b5563",
    },
    shortMiniPill: {
        backgroundColor: RED_BG,
        paddingHorizontal: 5,
        paddingVertical: 1,
        borderRadius: 4,
        marginLeft: 6,
    },
    shortMiniPillText: {
        fontSize: 10,
        color: RED_TEXT,
        fontWeight: "bold",
    },
    itemRightGroup: {
        flexDirection: "row",
        alignItems: "center",
    },
    slotQuickToggleBtn: {
        minWidth: 46,
        height: 28,
        borderRadius: 14,
        justifyContent: "center",
        alignItems: "center",
        paddingHorizontal: 6,
    },
    percBadgePill: {
        backgroundColor: GREEN_LIGHT,
        paddingHorizontal: 8,
        paddingVertical: 5,
        borderRadius: 8,
        minWidth: 52,
        alignItems: "center",
        justifyContent: "center",
    },
    percBadgePillAlert: {
        backgroundColor: RED_BG,
    },
    percBadgeText: {
        color: GREEN_TEXT,
        fontWeight: "bold",
        fontSize: 13,
    },
    percBadgeTextAlert: {
        color: RED_TEXT,
    },

    // ── Proper Anchored Dropdown Styles (No popup modals) ──
    dropdownSelectBoxActive: {
        backgroundColor: "#083e20",
        borderColor: "#34d399",
    },
    dropdownBackdrop: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 850,
    },
    floatingDropdownCard: {
        backgroundColor: WHITE,
        borderRadius: 14,
        paddingHorizontal: 12,
        paddingTop: 10,
        paddingBottom: 10,
        borderWidth: 1,
        borderColor: "#d1fae5",
        elevation: 35,
        zIndex: 9999,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.22,
        shadowRadius: 10,
        marginBottom: 8,
    },
    dropdownHeaderRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 8,
        paddingBottom: 6,
        borderBottomWidth: 1,
        borderBottomColor: "#f3f4f6",
    },
    dropdownHeaderTitle: {
        fontSize: 13,
        fontWeight: "bold",
        color: BLACK_TEXT,
    },
    dropdownItemRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 9,
        paddingHorizontal: 8,
        borderRadius: 8,
    },
    dropdownItemRowSelected: {
        backgroundColor: "#ecfdf5",
    },
    dropdownItemText: {
        fontSize: 13,
        fontWeight: "600",
        color: BLACK_TEXT,
    },
    dropdownItemTextSelected: {
        color: "#059669",
        fontWeight: "bold",
    },
    dropdownItemSubText: {
        fontSize: 11,
        color: GRAY_TEXT,
        marginTop: 2,
    },
    dropdownDividerLine: {
        height: 1,
        backgroundColor: "#f3f4f6",
        marginVertical: 4,
    },
    currentWeekTag: {
        backgroundColor: "#d1fae5",
        paddingHorizontal: 5,
        paddingVertical: 1,
        borderRadius: 4,
        marginLeft: 6,
    },
    currentWeekTagText: {
        fontSize: 9,
        fontWeight: "bold",
        color: "#065f46",
    },
    dropdownActionBtn: {
        backgroundColor: GREEN_HEADER,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 8,
        marginTop: 10,
    },
    dropdownActionBtnText: {
        color: WHITE,
        fontSize: 12,
        fontWeight: "bold",
    },

    // ── Modals / Bottom Sheets ──
    modalOverlay: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.6)",
        justifyContent: "flex-end",
    },
    selectionSheetCard: {
        backgroundColor: WHITE,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        paddingHorizontal: 18,
        paddingTop: 16,
        paddingBottom: 24,
    },
    sheetHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 12,
        paddingBottom: 8,
        borderBottomWidth: 1,
        borderBottomColor: "#f3f4f6",
    },
    sheetTitle: {
        fontSize: 16,
        fontWeight: "bold",
        color: BLACK_TEXT,
    },
    sheetSubTitle: {
        fontSize: 12,
        color: GRAY_TEXT,
        marginTop: 2,
    },
    sheetItemRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: 11,
        paddingHorizontal: 12,
        borderRadius: 10,
        marginVertical: 2,
    },
    sheetItemRowSelected: {
        backgroundColor: "#f0fdf4",
        borderWidth: 1,
        borderColor: "#bbf7d0",
    },
    sheetItemText: {
        fontSize: 14,
        fontWeight: "700",
        color: "#1f2937",
    },
    sheetItemTextSelected: {
        color: "#166534",
    },
    sheetItemSub: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 2,
    },
    sheetCurrentBadge: {
        backgroundColor: "#22c55e",
        paddingHorizontal: 5,
        paddingVertical: 1,
        borderRadius: 4,
        marginLeft: 6,
    },
    sheetCurrentBadgeText: {
        color: WHITE,
        fontSize: 9,
        fontWeight: "900",
    },
    sheetDivider: {
        height: 1,
        backgroundColor: "#e5e7eb",
        marginVertical: 4,
    },
    sheetActionBtn: {
        marginTop: 12,
        backgroundColor: GREEN_MID,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 8,
    },
    sheetActionBtnText: {
        color: WHITE,
        fontWeight: "bold",
        fontSize: 12,
    },

    // ── SCREEN 2: Detail Styles ──
    subHeaderCardDetail: {
        backgroundColor: GREEN_DARK,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        paddingHorizontal: 18,
        paddingTop: 14,
        paddingBottom: 16,
    },
    detailHeaderRow: {
        flexDirection: "row",
        alignItems: "center",
    },
    backBtnTouch: {
        padding: 4,
    },
    detailTitle: {
        color: WHITE,
        fontSize: 18,
        fontWeight: "bold",
    },
    detailSubtitle: {
        color: "#d1fae5",
        fontSize: 12,
        marginTop: 2,
    },
    detailBodyContainer: {
        flex: 1,
        backgroundColor: GRAY_BG,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        paddingHorizontal: 14,
        paddingTop: 14,
    },
    studentInfoCard: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: WHITE,
        borderRadius: 14,
        padding: 12,
        borderWidth: 1,
        borderColor: GRAY_BORDER,
        marginBottom: 10,
    },
    infoLeft: {
        flex: 1,
    },
    infoRow: {
        flexDirection: "row",
        alignItems: "center",
    },
    infoLabel: {
        width: 60,
        fontSize: 12,
        color: GRAY_TEXT,
    },
    infoValue: {
        fontSize: 14,
        fontWeight: "bold",
        color: BLACK_TEXT,
    },
    infoValueBold: {
        fontSize: 13,
        fontWeight: "bold",
        color: BLACK_TEXT,
    },
    secMiniBadge: {
        backgroundColor: "#f3f4f6",
        paddingHorizontal: 6,
        paddingVertical: 1,
        borderRadius: 4,
        borderWidth: 1,
        borderColor: "#e5e7eb",
    },
    secMiniBadgeText: {
        fontSize: 11,
        fontWeight: "bold",
        color: "#374151",
    },
    infoLecturesHeld: {
        fontSize: 12,
        fontWeight: "600",
        color: GREEN_MID,
    },
    percentPillBox: {
        backgroundColor: GREEN_LIGHT,
        borderRadius: 12,
        paddingHorizontal: 12,
        paddingVertical: 6,
        alignItems: "center",
    },
    percentPillBoxAlert: {
        backgroundColor: RED_BG,
    },
    percentPillValue: {
        fontSize: 18,
        fontWeight: "bold",
        color: GREEN_TEXT,
    },
    percentPillValueAlert: {
        color: RED_TEXT,
    },
    percentPillSub: {
        fontSize: 9,
        color: GREEN_TEXT,
        fontWeight: "700",
        marginTop: 1,
    },
    percentPillSubAlert: {
        color: RED_TEXT,
    },
    shortAttendanceAlertCard: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#fef2f2",
        borderRadius: 10,
        borderWidth: 1,
        borderColor: "#fecaca",
        padding: 8,
        marginBottom: 8,
    },
    alertCardTitle: {
        fontSize: 12,
        fontWeight: "bold",
        color: RED_TEXT,
    },
    alertCardDesc: {
        fontSize: 10,
        color: "#991b1b",
        marginTop: 1,
    },

    // ── Table Card ──
    tableCard: {
        flex: 1,
        backgroundColor: WHITE,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: GRAY_BORDER,
        overflow: "hidden",
        marginBottom: 10,
    },
    tableHeaderRow: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: GRAY_HEADER,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: GRAY_BORDER,
    },
    thText: {
        fontSize: 12,
        fontWeight: "bold",
        color: BLACK_TEXT,
    },
    trRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 12,
        paddingVertical: 9,
        borderBottomWidth: 1,
        borderBottomColor: GRAY_BORDER,
    },
    weekBadgeMini: {
        backgroundColor: "#e8f5e9",
        paddingHorizontal: 5,
        paddingVertical: 2,
        borderRadius: 4,
    },
    weekBadgeMiniText: {
        fontSize: 10,
        fontWeight: "700",
        color: GREEN_MID,
    },
    trDateText: {
        fontSize: 12,
        fontWeight: "600",
        color: BLACK_TEXT,
    },
    trTimeSlotText: {
        fontSize: 10,
        color: GREEN_MID,
        fontWeight: "600",
    },
    trDayText: {
        fontSize: 11,
        color: BLACK_TEXT,
    },
    imageIconBtn: {
        width: 30,
        height: 30,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: GREEN_TEXT,
        backgroundColor: GREEN_LIGHT,
        justifyContent: "center",
        alignItems: "center",
    },
    statusPillBtn: {
        minWidth: 46,
        height: 26,
        borderRadius: 13,
        justifyContent: "center",
        alignItems: "center",
    },
    statusPillPresent: {
        backgroundColor: GREEN_LIGHT,
        borderWidth: 1,
        borderColor: "#86efac",
    },
    statusPillAbsent: {
        backgroundColor: RED_BG,
        borderWidth: 1,
        borderColor: "#fca5a5",
    },
    statusPillText: {
        fontSize: 11,
        fontWeight: "bold",
    },
    statusTextPresent: {
        color: GREEN_TEXT,
    },
    statusTextAbsent: {
        color: RED_TEXT,
    },

    // ── Proof Image Modal ──
    modalContentCard: {
        width: "90%",
        backgroundColor: WHITE,
        borderRadius: 16,
        padding: 16,
        alignItems: "center",
        alignSelf: "center",
        marginTop: Dimensions.get("window").height * 0.15,
    },
    modalHeaderRow: {
        width: "100%",
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 12,
    },
    modalHeaderTitle: {
        fontSize: 15,
        fontWeight: "bold",
        color: BLACK_TEXT,
    },
    fullProofImage: {
        width: Dimensions.get("window").width - 80,
        height: 260,
        borderRadius: 10,
        backgroundColor: "#f3f4f6",
        marginBottom: 12,
    },
    noImageText: {
        fontSize: 13,
        color: GRAY_TEXT,
        marginVertical: 20,
    },
    modalDoneBtn: {
        backgroundColor: GREEN_HEADER,
        borderRadius: 8,
        paddingHorizontal: 20,
        paddingVertical: 8,
    },
    modalDoneBtnText: {
        color: WHITE,
        fontWeight: "bold",
        fontSize: 13,
    },

    // ── Export & Multi-Proof Styles ──
    stripExportBtn: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#0d9488",
        paddingHorizontal: 8,
        paddingVertical: 5,
        borderRadius: 8,
        marginRight: 6,
    },
    stripExportBtnTxt: {
        color: WHITE,
        fontSize: 11,
        fontWeight: "700",
    },
    exportStudentBtn: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#059669",
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.3)",
    },
    exportStudentBtnText: {
        color: WHITE,
        fontSize: 12,
        fontWeight: "bold",
    },
    lectureBadgeMiniSub: {
        fontSize: 10,
        color: GREEN_DARK,
        fontWeight: "bold",
        marginTop: 2,
    },
    proofPaginationRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        width: "100%",
        paddingHorizontal: 15,
        marginTop: 10,
    },
    proofNavBtn: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: GREEN_MID,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
    },
    proofNavBtnDisabled: {
        backgroundColor: "#e5e7eb",
    },
    proofNavBtnText: {
        color: WHITE,
        fontSize: 12,
        fontWeight: "bold",
    },
    proofPaginationText: {
        fontSize: 12,
        color: "#374151",
        fontWeight: "600",
    },
    pendingSlotBanner: {
        backgroundColor: "#fffbeb",
        borderRadius: 10,
        padding: 10,
        marginHorizontal: 16,
        marginTop: 10,
        marginBottom: 6,
        borderWidth: 1,
        borderColor: "#fde68a",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    pendingSlotBannerTitle: {
        fontSize: 12,
        fontWeight: "700",
        color: "#92400e",
    },
    pendingSlotBannerSub: {
        fontSize: 11,
        color: "#b45309",
        marginTop: 2,
    },
    pendingSlotMarkBtn: {
        backgroundColor: "#059669",
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 8,
    },
    pendingSlotMarkBtnText: {
        color: WHITE,
        fontSize: 12,
        fontWeight: "700",
    },
    blockchainBtnPill: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#047857",
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: "#34d399",
        marginLeft: 6,
    },
    blockchainBtnPillText: {
        color: WHITE,
        fontSize: 12,
        fontWeight: "bold",
    },
    bcModalOverlay: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.5)",
        justifyContent: "center",
        padding: 16,
    },
    bcModalContainer: {
        backgroundColor: WHITE,
        borderRadius: 18,
        padding: 16,
        maxHeight: "88%",
    },
    bcModalHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 12,
    },
    bcModalTitle: {
        fontSize: 16,
        fontWeight: "bold",
        color: "#111827",
    },
    bcModalSub: {
        fontSize: 12,
        color: "#6b7280",
    },
    bcVerifyBtn: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#176734",
        paddingVertical: 10,
        borderRadius: 10,
    },
    bcVerifyBtnText: {
        color: WHITE,
        fontWeight: "bold",
        fontSize: 13,
    },
    bcRefreshBtn: {
        paddingHorizontal: 12,
        justifyContent: "center",
        alignItems: "center",
        borderRadius: 10,
        borderWidth: 1,
        borderColor: "#176734",
        backgroundColor: "#f0fdf4",
    },
    bcStatusBanner: {
        padding: 10,
        borderRadius: 10,
        marginBottom: 10,
        borderWidth: 1,
    },
    bcStatusValid: {
        backgroundColor: "#f0fdf4",
        borderColor: "#bbf7d0",
    },
    bcStatusInvalid: {
        backgroundColor: "#fef2f2",
        borderColor: "#fecaca",
    },
    bcStatusText: {
        fontSize: 12.5,
        fontWeight: "bold",
    },
    bcBlockCard: {
        backgroundColor: "#f9fafb",
        borderWidth: 1,
        borderColor: "#e5e7eb",
        borderLeftWidth: 4,
        borderLeftColor: "#176734",
        borderRadius: 10,
        padding: 10,
        marginBottom: 8,
    },
    bcIndexBadge: {
        backgroundColor: "#176734",
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 10,
    },
    bcIndexBadgeText: {
        color: WHITE,
        fontSize: 11,
        fontWeight: "bold",
    },
    bcHashText: {
        fontSize: 11,
        color: "#4b5563",
        fontFamily: "monospace",
        marginTop: 2,
    },
    bcDataBox: {
        backgroundColor: WHITE,
        borderRadius: 6,
        padding: 6,
        marginTop: 6,
        borderWidth: 1,
        borderColor: "#e5e7eb",
    },
    bcDataText: {
        fontSize: 11.5,
        fontWeight: "600",
        color: "#111827",
    },
});

export default TeacherScreen3_ViewAttendance;
