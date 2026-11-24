import React, { useState, useEffect } from "react";
import {
    SafeAreaView,
    Text,
    View,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    Image,
    ActivityIndicator,
    Alert,
    Dimensions,
    Modal,
    Pressable,
    ScrollView
} from "react-native";
import { Checkbox } from "react-native-paper";
import Icon from 'react-native-vector-icons/MaterialIcons';
import { BASE_URL, setSessionUser } from "../services/api";
import { saveRememberedCredentials, getRememberedCredentials } from "../utils/storage";

const { width, height } = Dimensions.get('window');

const scale = (size) => (width / 375) * size;
const verticalScale = (size) => (height / 812) * size;
const moderateScale = (size, factor = 0.5) => size + (scale(size) - size) * factor;

const Login = ({ navigation }) => {

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [rememberMe, setRememberMe] = useState(false);
    const [selectedRole, setSelectedRole] = useState('Student');
    const [loading, setLoading] = useState(false);

    // Forgot Password Modal States
    const [forgotModalVisible, setForgotModalVisible] = useState(false);
    const [forgotEmail, setForgotEmail] = useState('');
    const [forgotRole, setForgotRole] = useState('Student');
    const [forgotNewPassword, setForgotNewPassword] = useState('');
    const [forgotShowPassword, setForgotShowPassword] = useState(false);
    const [forgotLoading, setForgotLoading] = useState(false);

    const roles = ['Teacher', 'Student', 'Admin'];

    // Load remembered credentials on mount
    useEffect(() => {
        try {
            const creds = getRememberedCredentials();
            if (creds && creds.rememberMe) {
                setEmail(creds.email || '');
                setSelectedRole(creds.role || 'Student');
                setRememberMe(true);
            }
        } catch (e) {
            console.log('[Login] Credential load error:', e);
        }
    }, []);

    const handleLogin = async () => {
        if (!email || !password) {
            Alert.alert("Validation Error", "Please enter email and password.");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(`${BASE_URL}/api/auth/login`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json"
                },
                body: JSON.stringify({
                    Email: email.trim(),
                    Password: password.trim(),
                    Role: selectedRole,
                }),
            });

            const responseText = await response.text();
            let data;

            try {
                data = JSON.parse(responseText);
            } catch (e) {
                data = { message: responseText };
            }

            if (data.message === "EMAIL NOT FOUND" || data === "EMAIL NOT FOUND") {
                Alert.alert("Not Found", "No account found with this email.");
            } else if (response.status === 401) {
                Alert.alert("Wrong Password", "Please check your password.");
            } else if (data.message === "Login successful") {
                // Save or clear remembered credentials
                saveRememberedCredentials(email.trim(), selectedRole, rememberMe);

                // Save user in global session memory
                setSessionUser(data.user);

                // Navigate based on role
                const role = selectedRole.toLowerCase();
                if (role === "student") {
                    navigation.navigate("StudentScreen1", { user: data.user });
                } else if (role === "teacher") {
                    navigation.navigate("TeacherMainScreen", { user: data.user });
                } else if (role === "admin") {
                    navigation.navigate("AdminScreen1", { user: data.user });
                }
            } else {
                const errorMsg = data.message || data.Message || data.ExceptionMessage || "Unexpected response";
                const detailedInfo = data.StackTrace ? `\n\nDetails: ${data.ExceptionMessage}` : "";
                Alert.alert("Server Message", errorMsg + detailedInfo);
            }
        } catch (error) {
            Alert.alert("Connection Error",
                "Technical details: " + error.message +
                "\n\n1. Ensure PC and Phone are on same network" +
                "\n2. Check API is running at " + BASE_URL
            );
        } finally {
            setLoading(false);
        }
    };

    const handleResetPassword = async () => {
        if (!forgotEmail.trim() || !forgotNewPassword.trim()) {
            Alert.alert("Validation Error", "Please enter both Email and New Password.");
            return;
        }

        try {
            setForgotLoading(true);
            const res = await fetch(`${BASE_URL}/api/auth/forgot-password`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json"
                },
                body: JSON.stringify({
                    Email: forgotEmail.trim(),
                    Role: forgotRole,
                    NewPassword: forgotNewPassword.trim()
                })
            });

            const resData = await res.json();
            if (res.ok) {
                Alert.alert("Success", resData.message || "Password updated successfully!");
                setEmail(forgotEmail.trim());
                setPassword(forgotNewPassword.trim());
                setSelectedRole(forgotRole);
                setForgotModalVisible(false);
            } else {
                Alert.alert("Error", resData.message || "Failed to reset password.");
            }
        } catch (err) {
            Alert.alert("Error", "Could not reach server: " + err.message);
        } finally {
            setForgotLoading(false);
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            {/* Header pinned at top, full width, outside scroll */}
            <View style={styles.headerContainer}>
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

            <View style={styles.overlay}>
                {/* Login Card */}
                <View style={styles.card}>
                    <View style={styles.welcomeSection}>
                        <Text style={styles.welcomeText}>Welcome!</Text>
                        <Text style={styles.signInText}>Sign in to your account</Text>
                    </View>

                    {/* Select Role Radio Buttons */}
                    <View style={styles.roleContainer}>
                        <Text style={styles.labelText}>Select Role</Text>
                        <View style={styles.radioGroup}>
                            {roles.map((role) => (
                                <TouchableOpacity
                                    key={role}
                                    style={styles.radioOption}
                                    onPress={() => setSelectedRole(role)}
                                    activeOpacity={0.7}
                                >
                                    <View style={styles.radioCircle}>
                                        {selectedRole === role && (
                                            <View style={styles.radioInner} />
                                        )}
                                    </View>
                                    <Text style={styles.radioLabel}>{role}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>

                    {/* Email Input */}
                    <View style={styles.inputContainer}>
                        <Text style={styles.labelText}>Email Address</Text>
                        <View style={styles.inputWrapper}>
                            <Icon name="email" size={moderateScale(20)} color="#828282" style={styles.inputIcon} />
                            <TextInput
                                style={styles.inputWithIcon}
                                value={email}
                                onChangeText={setEmail}
                                placeholder="Enter your email"
                                placeholderTextColor="#999"
                                keyboardType="email-address"
                                autoCapitalize="none"
                            />
                        </View>
                    </View>

                    {/* Password Input with Show/Hide Toggle */}
                    <View style={styles.inputContainer}>
                        <Text style={styles.labelText}>Password</Text>
                        <View style={styles.inputWrapper}>
                            <Icon name="lock" size={moderateScale(20)} color="#828282" style={styles.inputIcon} />
                            <TextInput
                                style={styles.inputWithIcon}
                                value={password}
                                onChangeText={setPassword}
                                placeholder="Enter your password"
                                placeholderTextColor="#999"
                                secureTextEntry={!showPassword}
                            />
                            <TouchableOpacity
                                onPress={() => setShowPassword(!showPassword)}
                                style={styles.eyeBtn}
                                activeOpacity={0.7}
                            >
                                <Icon
                                    name={showPassword ? "visibility" : "visibility-off"}
                                    size={moderateScale(22)}
                                    color="#828282"
                                />
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* Remember Me Checkbox */}
                    <View style={styles.checkboxContainer}>
                        <Checkbox
                            status={rememberMe ? 'checked' : 'unchecked'}
                            onPress={() => setRememberMe(!rememberMe)}
                            color="#0e7245"
                        />
                        <Text style={styles.rememberText}>Remember me</Text>
                    </View>

                    {/* Sign In Button */}
                    <TouchableOpacity
                        style={[styles.signInButton, loading && { opacity: 0.7 }]}
                        onPress={handleLogin}
                        disabled={loading}
                    >
                        {loading
                            ? <ActivityIndicator color="#fff" />
                            : <Text style={styles.signInButtonText}>Sign In</Text>
                        }
                    </TouchableOpacity>

                    {/* Forgot Password Link */}
                    <TouchableOpacity
                        onPress={() => {
                            setForgotEmail(email);
                            setForgotRole(selectedRole);
                            setForgotNewPassword('');
                            setForgotModalVisible(true);
                        }}
                        activeOpacity={0.7}
                    >
                        <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
                    </TouchableOpacity>
                </View>
            </View>

            {/* ── Forgot Password Modal ── */}
            <Modal
                visible={forgotModalVisible}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setForgotModalVisible(false)}
            >
                <Pressable
                    style={styles.modalOverlay}
                    onPress={() => setForgotModalVisible(false)}
                >
                    <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Reset Password</Text>
                            <TouchableOpacity onPress={() => setForgotModalVisible(false)}>
                                <Icon name="close" size={24} color="#666" />
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false}>
                            {/* Role Select in Modal */}
                            <Text style={[styles.labelText, { marginTop: 10 }]}>Role</Text>
                            <View style={styles.radioGroup}>
                                {roles.map((r) => (
                                    <TouchableOpacity
                                        key={r}
                                        style={styles.radioOption}
                                        onPress={() => setForgotRole(r)}
                                        activeOpacity={0.7}
                                    >
                                        <View style={styles.radioCircle}>
                                            {forgotRole === r && <View style={styles.radioInner} />}
                                        </View>
                                        <Text style={styles.radioLabel}>{r}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>

                            {/* Email Address */}
                            <Text style={[styles.labelText, { marginTop: 15 }]}>Registered Email</Text>
                            <View style={styles.inputWrapper}>
                                <Icon name="email" size={20} color="#828282" style={styles.inputIcon} />
                                <TextInput
                                    style={styles.inputWithIcon}
                                    value={forgotEmail}
                                    onChangeText={setForgotEmail}
                                    placeholder="e.g. user@biit.edu.pk"
                                    placeholderTextColor="#999"
                                    keyboardType="email-address"
                                    autoCapitalize="none"
                                />
                            </View>

                            {/* New Password */}
                            <Text style={[styles.labelText, { marginTop: 15 }]}>New Password</Text>
                            <View style={styles.inputWrapper}>
                                <Icon name="lock" size={20} color="#828282" style={styles.inputIcon} />
                                <TextInput
                                    style={styles.inputWithIcon}
                                    value={forgotNewPassword}
                                    onChangeText={setForgotNewPassword}
                                    placeholder="Enter new password"
                                    placeholderTextColor="#999"
                                    secureTextEntry={!forgotShowPassword}
                                />
                                <TouchableOpacity
                                    onPress={() => setForgotShowPassword(!forgotShowPassword)}
                                    style={styles.eyeBtn}
                                >
                                    <Icon
                                        name={forgotShowPassword ? "visibility" : "visibility-off"}
                                        size={22}
                                        color="#828282"
                                    />
                                </TouchableOpacity>
                            </View>

                            {/* Submit Button */}
                            <TouchableOpacity
                                style={[styles.signInButton, { marginTop: 22 }, forgotLoading && { opacity: 0.7 }]}
                                onPress={handleResetPassword}
                                disabled={forgotLoading}
                            >
                                {forgotLoading
                                    ? <ActivityIndicator color="#fff" />
                                    : <Text style={styles.signInButtonText}>Confirm Reset</Text>
                                }
                            </TouchableOpacity>
                        </ScrollView>
                    </Pressable>
                </Pressable>
            </Modal>
        </SafeAreaView>
    );

};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#176734',
    },
    overlay: {
        flex: 1,
        paddingHorizontal: width * 0.05,
        paddingTop: verticalScale(35),
        backgroundColor: '#176734',
        alignItems: 'center',

    },
    headerContainer: {
        width: '100%',
        backgroundColor: '#1a7a3c',
        paddingHorizontal: width * 0.04,
        paddingVertical: verticalScale(20),
        marginBottom: 30,
        marginTop: 40,
    },
    logoWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    logo: {
        width: moderateScale(42),
        height: moderateScale(42),
        borderRadius: moderateScale(21),
        backgroundColor: '#fff',
        marginRight: moderateScale(10),
    },
    textContainer: {
        flex: 1,
    },
    instituteName: {
        fontSize: moderateScale(13),
        fontWeight: 'bold',
        color: '#ffffff',
        marginBottom: verticalScale(2),
        fontFamily: 'TimesNewRoman',
        flexShrink: 1,
    },
    attendancePortal: {
        fontSize: moderateScale(11),
        color: '#ffffff',
        fontFamily: 'TimesNewRoman',
        fontWeight: '600',
    },
    card: {
        width: '100%',
        backgroundColor: '#fff',
        borderRadius: moderateScale(12),
        padding: moderateScale(20),
        shadowColor: '#000',
        shadowOffset: {
            width: 0,
            height: 2,
        },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
        elevation: 5,
    },
    welcomeSection: {
        alignItems: 'center',
        marginBottom: verticalScale(20),
    },
    welcomeText: {
        fontSize: moderateScale(22),
        fontWeight: 'bold',
        color: '#0e7245',
        marginBottom: verticalScale(6),
        fontFamily: 'TimesNewRoman',
    },
    signInText: {
        fontSize: moderateScale(14),
        color: '#666',
        fontFamily: 'TimesNewRoman',
    },
    roleContainer: {
        marginBottom: verticalScale(16),
    },
    radioGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: verticalScale(8),
        gap: width * 0.04,
    },
    radioOption: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    radioCircle: {
        width: moderateScale(18),
        height: moderateScale(18),
        borderRadius: moderateScale(9),
        borderWidth: 2,
        borderColor: '#0e7245',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: moderateScale(6),
    },
    radioInner: {
        width: moderateScale(9),
        height: moderateScale(9),
        borderRadius: moderateScale(4.5),
        backgroundColor: '#0e7245',
    },
    radioLabel: {
        fontSize: moderateScale(13),
        color: '#333',
        fontFamily: 'TimesNewRoman',
    },
    inputContainer: {
        marginBottom: verticalScale(16),
    },
    labelText: {
        fontSize: moderateScale(13),
        fontWeight: '500',
        color: '#333',
        marginBottom: verticalScale(6),
        fontFamily: 'TimesNewRoman',
    },
    inputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1.5,
        borderColor: '#0a633b',
        borderRadius: moderateScale(8),
        backgroundColor: '#fafafa',
    },
    inputIcon: {
        paddingLeft: moderateScale(12),
    },
    eyeBtn: {
        paddingHorizontal: moderateScale(12),
        paddingVertical: verticalScale(8),
    },
    inputWithIcon: {
        flex: 1,
        paddingHorizontal: moderateScale(12),
        paddingVertical: verticalScale(10),
        fontSize: moderateScale(13),
        color: '#333',
        fontFamily: 'TimesNewRoman',
    },
    checkboxContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: verticalScale(20),
    },
    rememberText: {
        marginLeft: moderateScale(8),
        fontSize: moderateScale(13),
        color: '#131212',
        fontFamily: 'TimesNewRoman',
    },
    signInButton: {
        backgroundColor: '#0e7245',
        borderRadius: moderateScale(25),
        paddingVertical: verticalScale(12),
        alignItems: 'center',
        marginBottom: verticalScale(12),
    },
    signInButtonText: {
        color: '#fff',
        fontSize: moderateScale(15),
        fontWeight: 'bold',
        fontFamily: 'TimesNewRoman',
    },
    forgotPasswordText: {
        textAlign: 'center',
        color: '#0e7245',
        fontSize: moderateScale(13),
        fontFamily: 'TimesNewRoman',
        textDecorationLine: 'none',
    },

    // Modal Styles
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    modalCard: {
        width: '100%',
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 20,
        maxHeight: '85%',
        elevation: 8,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
        paddingBottom: 10,
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#176734',
        fontFamily: 'TimesNewRoman',
    },
});

export default Login;
