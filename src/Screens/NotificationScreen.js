import React, { useState, useEffect } from "react";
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
import Octicons from 'react-native-vector-icons/Octicons';

const RequestCard = ({ req, onAction }) => (
    <View style={[styles.timetablecard, req.Status !== 'Pending' && { backgroundColor: '#f3f4f6', borderColor: '#d1d5db' }]}>
        <View style={{ padding: 15 }}>
            <View style={{ flexDirection: "row", justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <Text style={styles.studentName}>{req.StudentName}</Text>
                <View style={[styles.statusBadge, { backgroundColor: req.Status === 'Pending' ? '#fff7ed' : '#f0fdf4' }]}>
                    <Text style={[styles.statusText, { color: req.Status === 'Pending' ? '#9a3412' : '#166534' }]}>{req.Status}</Text>
                </View>
            </View>

            <Text style={styles.rollNo}>ID-{req.StudentId}</Text>

            <View style={styles.courseRow}>
                <Text style={styles.courseName}>{req.CourseName}</Text>
                <Text style={styles.dot}>•</Text>
                <Text style={styles.sectionName}>{req.SectionName}</Text>
                <Text style={styles.dot}>•</Text>
                <View style={styles.dateRow}>
                    <Feather name="clock" color="#666" size={12} />
                    <Text style={styles.attDate}>{new Date(req.AttDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</Text>
                </View>
            </View>

            <Text style={styles.requestedOn}>
                Requested on {new Date(req.RequestDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
            </Text>

            {req.Status === 'Pending' && (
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
);

const NotificationScreen = ({ route, navigation }) => {
    const { user } = route.params || {};
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchRequests();
    }, [user?.id]);

    const fetchRequests = async () => {
        try {
            setLoading(true);
            const { fetchApi } = require("../services/api");
            const data = await fetchApi(`/api/teacher/${user?.id || 1}/requests`);
            setRequests(data);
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
                <View style={styles.navRow}>
                    <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                        <MaterialCommunityIcons name="arrow-left" color="#176734" size={24} />
                        <Text style={styles.backText}>Back</Text>
                    </TouchableOpacity>

                    <View style={styles.pendingBadge}>
                        <Text style={styles.pendingText}>{requests.filter(r => r.Status === 'Pending').length} Pending Requests</Text>
                    </View>

                    <TouchableOpacity style={styles.logoutBtn} onPress={() => navigation.navigate("Login")}>
                        <MaterialCommunityIcons name="logout" color="#fff" size={20} />
                    </TouchableOpacity>
                </View>

                <Text style={styles.title}>Attendance Recheck Requests</Text>
                <Text style={styles.subtitle}>Review and respond to student attendance recheck requests</Text>

                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
                    {loading ? (
                        <ActivityIndicator size="large" color="#176734" style={{ marginTop: 40 }} />
                    ) : requests.length === 0 ? (
                        <View style={styles.emptyContainer}>
                            <MaterialCommunityIcons name="bell-off-outline" size={60} color="#ccc" />
                            <Text style={styles.emptyText}>No recheck requests found.</Text>
                        </View>
                    ) : (
                        requests.map((req, index) => (
                            <RequestCard
                                key={index}
                                req={req}
                                onAction={handleAction}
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
    headerArea: { padding: 16, paddingTop: 50, backgroundColor: '#176734' },
    logoWrapper: { flexDirection: 'row', alignItems: 'center' },
    logo: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#fff', marginRight: 12 },
    textContainer: { flex: 1 },
    instituteName: { fontSize: 14, fontWeight: 'bold', color: '#fff' },
    attendancePortal: { fontSize: 12, color: '#d4f0dc' },

    contentCard: { flex: 1, backgroundColor: '#fff', borderTopLeftRadius: 25, borderTopRightRadius: 25, paddingHorizontal: 16, paddingTop: 20 },

    navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
    backBtn: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    backText: { fontSize: 16, color: '#176734', fontWeight: 'bold' },
    pendingBadge: { paddingHorizontal: 15, paddingVertical: 8, marginLeft: 100, borderRadius: 20, borderWidth: 1, borderColor: '#176734', backgroundColor: '#f0fdf4' },
    pendingText: { color: '#176734', fontWeight: 'bold', fontSize: 14 },
    logoutBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#dc2626', justifyContent: 'center', alignItems: 'center' },

    title: { fontSize: 22, fontWeight: 'bold', color: '#176734', marginBottom: 5 },
    subtitle: { fontSize: 13, color: '#666', marginBottom: 20 },

    timetablecard: { backgroundColor: '#f0fdf4', borderRadius: 15, borderWidth: 1, borderColor: '#176734', marginBottom: 15, elevation: 2 },
    studentName: { fontSize: 18, fontWeight: 'bold', color: '#111' },
    statusBadge: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: 12 },
    statusText: { fontSize: 12, fontWeight: 'bold' },
    rollNo: { fontSize: 14, color: '#666', marginTop: 2, marginBottom: 8 },

    courseRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginBottom: 10 },
    courseName: { fontSize: 14, color: '#111', fontWeight: '500' },
    sectionName: { fontSize: 14, color: '#666' },
    dot: { marginHorizontal: 8, color: '#ccc' },
    dateRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    attDate: { fontSize: 13, color: '#666' },

    requestedOn: { fontSize: 12, color: '#9ca3af', marginBottom: 15 },

    btnRow: { flexDirection: 'row', gap: 10 },
    approveBtn: { flex: 1, backgroundColor: '#176734', borderRadius: 10, paddingVertical: 10, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
    rejectBtn: { flex: 1, backgroundColor: '#dc2626', borderRadius: 10, paddingVertical: 10, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
    btnText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },

    emptyContainer: { alignItems: 'center', marginTop: 60 },
    emptyText: { color: '#9ca3af', marginTop: 10, fontSize: 16 }
});

export default NotificationScreen;