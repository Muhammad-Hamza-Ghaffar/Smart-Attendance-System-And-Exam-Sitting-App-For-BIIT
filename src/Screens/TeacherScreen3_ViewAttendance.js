import React, { useState, useCallback, memo, useEffect } from "react";
import {
    SafeAreaView,
    Text,
    View,
    TouchableOpacity,
    StyleSheet,
    Image,
    StatusBar,
    FlatList,
    TextInput,
    Dimensions,
    ActivityIndicator,
    Alert,
} from "react-native";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import Icon from "react-native-vector-icons/MaterialIcons";

// ── Colors ──
const GREEN = "#176734";
const GREEN_LIGHT = "#e8f5e9";
const WHITE = "#ffffff";
const GRAY = "#6b7280";
const RED = "#dc2626";

// ── Calendar helpers ──
const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
];
const DAY_HEADERS = ["S", "M", "T", "W", "T", "F", "S"];

function getFirstDayOfWeek(year, month) {
    return new Date(year, month, 1).getDay();
}

// ── Dimensions ──
const SCREEN_WIDTH = Dimensions.get("window").width;
const CARD_PADDING = 14 * 2;
const SCREEN_PAD = 16 * 2;
const GAP = 4;
const CELL_SIZE = Math.floor(
    (SCREEN_WIDTH - SCREEN_PAD - CARD_PADDING - GAP * 6) / 7
);

// ─────────────────────────────────────────
// Single day cell
// ─────────────────────────────────────────
const DayCell = ({ day, status, onPress }) => {
    let cellStyle = styles.dayCellNeutral;
    let textStyle = styles.dayNumNeutral;

    if (status === "Present") {
        cellStyle = styles.dayCellPresent;
        textStyle = styles.dayNumPresent;
    } else if (status === "Absent") {
        cellStyle = styles.dayCellAbsent;
        textStyle = styles.dayNumAbsent;
    }

    return (
        <TouchableOpacity 
            style={[styles.dayCell, cellStyle]} 
            onPress={onPress}
            activeOpacity={0.7}
            disabled={!onPress}
        >
            <Text style={[styles.dayNum, textStyle]}>{day}</Text>
        </TouchableOpacity>
    );
};

const EmptyCell = () => <View style={styles.dayCell} />;

// ─────────────────────────────────────────
// Calendar grid
// ─────────────────────────────────────────
const CalendarGrid = memo(({ attendanceMap, month, year, onToggleStatus }) => {
    const totalDays = DAYS_IN_MONTH[month];
    const startOffset = getFirstDayOfWeek(year, month);

    const cells = [];
    for (let i = 0; i < startOffset; i++) {
        cells.push(<EmptyCell key={`e-${i}`} />);
    }
    for (let day = 1; day <= totalDays; day++) {
        const attRecord = attendanceMap[day];
        cells.push(
            <DayCell
                key={day}
                day={day}
                status={attRecord?.Status}
                onPress={attRecord ? () => onToggleStatus(day, attRecord) : null}
            />
        );
    }

    return (
        <View>
            <View style={styles.dayHeaderRow}>
                {DAY_HEADERS.map((d, i) => (
                    <View key={i} style={styles.dayHeaderCell}>
                        <Text style={styles.dayHeaderText}>{d}</Text>
                    </View>
                ))}
            </View>
            <View style={styles.daysGrid}>
                {cells}
            </View>
        </View>
    );
});

// ─────────────────────────────────────────
// Student Card
// ─────────────────────────────────────────
const StudentCard = memo(({ student, onToggleStatus }) => {
    const [month, setMonth] = useState(new Date().getMonth());
    const [year, setYear] = useState(new Date().getFullYear());

    const attendanceList = student.attendance || [];
    const filteredAttendance = attendanceList.filter(a => {
        const d = new Date(a.Date);
        return d.getMonth() === month && d.getFullYear() === year;
    });

    const presentCount = attendanceList.filter(a => a.Status === "Present").length;
    const totalCount = attendanceList.length;
    const percent = totalCount > 0 ? ((presentCount / totalCount) * 100).toFixed(1) : "0.0";

    // Map day -> record for quick lookup
    const attendanceMap = {};
    filteredAttendance.forEach(a => {
        attendanceMap[new Date(a.Date).getDate()] = a;
    });

    const goToPrevMonth = useCallback(() => {
        setMonth((m) => {
            if (m === 0) { setYear((y) => y - 1); return 11; }
            return m - 1;
        });
    }, []);

    const goToNextMonth = useCallback(() => {
        setMonth((m) => {
            if (m === 11) { setYear((y) => y + 1); return 0; }
            return m + 1;
        });
    }, []);

    return (
        <View style={styles.studentCard}>
            <View style={styles.cardTopRow}>
                <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={styles.studentName}>{student.Name}</Text>
                    <Text style={styles.studentRoll}>ID-{student.StudentId}</Text>
                </View>
                <View style={styles.percentWrap}>
                    <Text style={styles.percentText}>{percent}%</Text>
                    <Text style={styles.fractionText}>
                        {presentCount}/{totalCount}
                    </Text>
                </View>
            </View>

            {student.CoursePercentage !== undefined && (
                <View style={styles.courseMergedBadge}>
                    <MaterialCommunityIcons name="merge" size={14} color={GREEN} />
                    <Text style={styles.courseMergedText}>Course Overall: {student.CoursePercentage}%</Text>
                </View>
            )}

            <View style={styles.monthRow}>
                <TouchableOpacity onPress={goToPrevMonth} style={styles.arrowBtn}>
                    <Text style={styles.arrowText}>{"<"}</Text>
                </TouchableOpacity>
                <Text style={styles.monthLabel}>{MONTH_NAMES[month]} {year}</Text>
                <TouchableOpacity onPress={goToNextMonth} style={styles.arrowBtn}>
                    <Text style={styles.arrowText}>{">"}</Text>
                </TouchableOpacity>
            </View>

            <CalendarGrid
                attendanceMap={attendanceMap}
                month={month}
                year={year}
                onToggleStatus={(day, record) => onToggleStatus(student.StudentId, record)}
            />
        </View>
    );
});

// ─────────────────────────────────────────
// Main Screen
// ─────────────────────────────────────────
const TeacherScreen3_ViewAttendance = ({ route, navigation }) => {
    const { secId, subject, section, user } = route.params || {};
    const [students, setStudents] = useState([]);
    const [searchText, setSearchText] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [changes, setChanges] = useState({}); // { attId: newStatus }

    useEffect(() => {
        fetchAttendance();
    }, [secId]);

    const fetchAttendance = async () => {
        if (!secId) return;
        try {
            setLoading(true);
            const { fetchApi } = require('../services/api');
            const data = await fetchApi(`/api/attendance/section/${secId}`);
            
            // Group by student
            const grouped = {};
            data.forEach(a => {
                if (!grouped[a.StudentId]) {
                    grouped[a.StudentId] = {
                        StudentId: a.StudentId,
                        Name: a.Name,
                        CoursePercentage: a.CoursePercentage,
                        attendance: []
                    };
                }
                grouped[a.StudentId].attendance.push(a);
            });
            
            setStudents(Object.values(grouped));
        } catch (error) {
            console.error("Failed to fetch attendance:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleToggleStatus = (studentId, record) => {
        const currentStatus = changes[record.AttId] || record.Status;
        const newStatus = currentStatus === "Present" ? "Absent" : "Present";
        
        setChanges(prev => ({
            ...prev,
            [record.AttId]: newStatus
        }));

        // Update local state for UI responsiveness
        setStudents(prev => prev.map(s => {
            if (s.StudentId === studentId) {
                return {
                    ...s,
                    attendance: s.attendance.map(a => 
                        a.AttId === record.AttId ? { ...a, Status: newStatus } : a
                    )
                };
            }
            return s;
        }));
    };

    const handleSave = async () => {
        const changeList = Object.entries(changes).map(([attId, status]) => ({
            AttId: parseInt(attId),
            Status: status
        }));

        if (changeList.length === 0) {
            Alert.alert("No Changes", "You haven't made any changes to save.");
            return;
        }

        try {
            setSaving(true);
            const { fetchApi } = require('../services/api');
            await fetchApi('/api/attendance/update', {
                method: 'POST',
                body: JSON.stringify({ Changes: changeList })
            });
            Alert.alert("Success", "Attendance records updated successfully!");
            setChanges({});
        } catch (error) {
            Alert.alert("Error", "Failed to save changes.");
        } finally {
            setSaving(false);
        }
    };

    const filtered = students.filter(
        (s) =>
            s.Name.toLowerCase().includes(searchText.toLowerCase()) ||
            s.StudentId.toString().includes(searchText.toLowerCase())
    );

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor={GREEN} />

            <View style={styles.header}>
                <Image
                    source={require("../assets/images/logo_biit.jpg")}
                    style={styles.logo}
                    resizeMode="contain"
                />
                <View style={styles.headerTextWrap}>
                    <Text style={styles.instituteName}>
                        Barani Institute Of Information Technology
                    </Text>
                    <Text style={styles.portalLabel}>Attendance Portal</Text>
                </View>
            </View>

            <View style={styles.contentCard}>
                <View style={styles.navRow}>
                    <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                        <Icon name="arrow-back" size={18} color={GREEN} />
                        <Text style={styles.backText}>Back</Text>
                    </TouchableOpacity>
                    
                    {!!Object.keys(changes).length && (
                        <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
                            {saving ? (
                                <ActivityIndicator size="small" color="#fff" />
                            ) : (
                                <>
                                    <MaterialCommunityIcons name="content-save" size={16} color={WHITE} />
                                    <Text style={styles.saveBtnText}>Save Changes</Text>
                                </>
                            )}
                        </TouchableOpacity>
                    )}
                </View>

                <Text style={styles.pageTitle}>Attendance Records</Text>
                <Text style={styles.pageSubtitle}>{subject} - {section}</Text>

                <View style={styles.searchBar}>
                    <Icon name="search" size={18} color={GRAY} style={{ marginRight: 8 }} />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search by student name or ID..."
                        placeholderTextColor={GRAY}
                        value={searchText}
                        onChangeText={setSearchText}
                    />
                </View>

                {loading ? (
                    <ActivityIndicator size="large" color={GREEN} style={{ marginTop: 40 }} />
                ) : (
                    <FlatList
                        data={filtered}
                        keyExtractor={(item) => item.StudentId.toString()}
                        renderItem={({ item }) => (
                            <StudentCard 
                                student={item} 
                                onToggleStatus={handleToggleStatus}
                            />
                        )}
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={styles.listContent}
                        ListEmptyComponent={<Text style={styles.emptyText}>No records found.</Text>}
                    />
                )}
            </View>
        </SafeAreaView>
    );
};

export default TeacherScreen3_ViewAttendance;

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: GREEN },
    header: { flexDirection: "row", alignItems: "center", backgroundColor: GREEN, paddingHorizontal: 16, paddingVertical: 12 , marginTop:40,},
    logo: { width: 48, height: 48, borderRadius: 24, backgroundColor: WHITE, marginRight: 10 },
    headerTextWrap: { flex: 1 },
    instituteName: { fontSize: 14, fontWeight: "bold", color: WHITE },
    portalLabel: { fontSize: 12, color: "#d4f0dc", marginTop: 2 },

    contentCard: { flex: 1, backgroundColor: WHITE, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 16, paddingTop: 14, marginTop: 4 },
    navRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
    backBtn: { flexDirection: "row", alignItems: "center", gap: 4 },
    backText: { fontSize: 16, color: GREEN, fontWeight: "600" },
    
    fractionText: {
        fontSize: 10,
        color: GRAY,
        fontWeight: "bold",
    },
    courseMergedBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: GREEN_LIGHT,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 10,
        marginTop: 5,
        alignSelf: 'flex-start',
        borderWidth: 1,
        borderColor: 'rgba(23,103,52,0.2)',
    },
    courseMergedText: {
        fontSize: 11,
        color: GREEN,
        fontWeight: 'bold',
        marginLeft: 4,
    },
    saveBtn: { flexDirection: "row", alignItems: "center", backgroundColor: GREEN, borderRadius: 20, paddingHorizontal: 15, paddingVertical: 8, gap: 6 },
    saveBtnText: { color: WHITE, fontSize: 14, fontWeight: "600" },
    monthRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginVertical: 10,
    },

    pageTitle: { fontSize: 22, fontWeight: "bold", color: GREEN, marginBottom: 2 },
    pageSubtitle: { fontSize: 13, color: GRAY, marginBottom: 12 },

    searchBar: { flexDirection: "row", alignItems: "center", backgroundColor: "#f3f4f6", borderRadius: 10, borderWidth: 1, borderColor: "#e5e7eb", paddingHorizontal: 12, paddingVertical: 8, marginBottom: 14 },
    searchInput: { flex: 1, fontSize: 14, color: "#111827", paddingVertical: 0 },

    listContent: { paddingBottom: 30 },
    emptyText: { textAlign: "center", color: GRAY, marginTop: 30, fontSize: 15 },

    studentCard: { backgroundColor: GREEN_LIGHT, borderRadius: 14, borderWidth: 1.5, borderColor: GREEN, padding: 14, marginBottom: 14 },
    cardTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 },
    studentName: { fontSize: 16, fontWeight: "700", color: "#111827" },
    studentRoll: { fontSize: 13, color: GRAY, marginTop: 2 },
    percentWrap: { alignItems: "flex-end" },
    percentText: { fontSize: 20, fontWeight: "bold", color: GREEN },
    fractionText: { fontSize: 13, color: GRAY },

    monthRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderWidth: 1, borderColor: "#c8e6c9", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 8, backgroundColor: WHITE },
    arrowBtn: { paddingHorizontal: 8 },
    arrowText: { fontSize: 16, color: "#333", fontWeight: "600" },
    monthLabel: { fontSize: 15, fontWeight: "600", color: "#111827" },

    dayHeaderRow: { flexDirection: "row", marginBottom: 4 },
    dayHeaderCell: { width: CELL_SIZE, alignItems: "center", marginRight: GAP },
    dayHeaderText: { fontSize: 12, fontWeight: "700", color: GRAY },

    daysGrid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
    dayCell: { width: CELL_SIZE, height: CELL_SIZE, borderRadius: 8, justifyContent: "center", alignItems: "center" },
    dayNum: { fontSize: 13, fontWeight: "600" },

    dayCellPresent: { backgroundColor: GREEN },
    dayNumPresent: { color: WHITE },
    dayCellAbsent: { backgroundColor: WHITE, borderWidth: 2, borderColor: RED },
    dayNumAbsent: { color: RED },
    dayCellNeutral: { backgroundColor: WHITE, borderWidth: 1, borderColor: "#d1d5db" },
    dayNumNeutral: { color: "#374151" },
});