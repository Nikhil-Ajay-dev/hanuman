import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ImageBackground,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  TextInput,
  TouchableOpacity,
  Image,
  StatusBar,
  ActivityIndicator,
  Linking,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFormik } from "formik";
import * as Yup from "yup";
import { showErrorToast, showSuccessToast } from "../utils/showToast";
import {
  commonAPICall,
  GENERATE_CAPTCHA,
  LOGIN_END_POINT,
} from "../utils/utils";
import { useDispatch, useSelector } from "react-redux";
import { login } from "../actions";
import { useNavigation } from "@react-navigation/native";
import axios from "axios";

const HELPLINE_DISPLAY = "1800-425-5909";
const HELPLINE_TEL = "tel:18004255909";

const GREEN = {
  deep: "#1B5E20",
  leaf: "#2E7D32",
  soft: "#E8F5E9",
  pale: "#F1F8E9",
  border: "#A5D6A7",
  text: "#0F3D14",
  muted: "#5B7A5E",
  danger: "#DC2626",
};

function Home() {
  const dispatch = useDispatch();
  const navigation = useNavigation();

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const [captchaImage, setCaptchaImage] = useState("");
  const [storedCaptchaId, setStoredCaptchaId] = useState("");
  const [captchaLoading, setCaptchaLoading] = useState(false);

  // NEW: prevents captcha call before environment status is resolved
  const [statusResolved, setStatusResolved] = useState(false);


  const status = useSelector((state) => state.StatusReducer.status);

  const devprodstatus = async () => {
    try {
      const res = await axios.get(
        "https://swapi.dev.nidhi.apcfss.in/apsawmills/api/open/getHarithaStatus",
      );

      if (res.status === 200 && Array.isArray(res.data?.harithaStatus)) {
        const hanuman = res.data.harithaStatus.find(
          (item) => item.name === "Hanuman",
        );

        if (hanuman) {
          // FIXED: status === true means PROD
          dispatch({
            type: hanuman.status ? "SHOW_PROD" : "SHOW_DEV",
          });
        }
      }
    } catch (error) {
      console.error("Error fetching status:", error);
    } finally {
      // Resolve regardless so captcha can still fire even if status call fails
      setStatusResolved(true);
    }
  };

  useEffect(() => {
    devprodstatus();
  }, []);

  const formik = useFormik({
    initialValues: { username: "", password: "", captcha: "" },
    validationSchema: Yup.object({
      username: Yup.string().required("Username is required"),
      password: Yup.string().required("Password is required"),
      captcha: Yup.string()
        .required("Captcha is required")
        .length(6, "Captcha must be exactly 6 characters"),
    }),
    onSubmit: handleLogin,
  });

async function handleLogin(values) {
  const errors = await formik.validateForm();
  if (Object.keys(errors).length > 0) {
    formik.setTouched({ username: true, password: true, captcha: true });
    return;
  }

  try {
    setLoading(true);
    const payload = {
      username: values.username.trim(),
      password: btoa(values.password),
      deptCaptcha: values.captcha.trim(),
      storedCaptchaId,
      latitude: null,
      longitude: null,
      loginSource: "mobile",
    };

    const response = await commonAPICall(
      LOGIN_END_POINT,
      payload,
      "post",
      dispatch,
    );

    if (response.status === 200) {
      const loginPayload = {
        isLoggedIn: true,
        isDefaultPassword: response.data.isDefaultPassword,
        isProfileUpdated: response.data.isProfileUpdated,
        officerName: response.data.officerName,
        mobile: response.data.mobile,
        parents: response.data.parents,
        services: response.data.services,
        roleId: response.data.roleId,
        userId: response.data.userId,
        username: response.data.username,
        token: response.data.token,
        roleName: response.data.roleName,
        photoPath: response.data.photoPath,
        lastLoginTime: response.data.lastLoginTime,
        uuid: response.data.uuid,
        lastLogoutTime: response.data.lastLogoutTime,
        lastFailureAttemptTime: response.data.lastFailureAttemptTime,
        passwordSinceUpdated: response.data.passwordSinceUpdated,
        latitude: response.data.latitude,
        longitude: response.data.longitude,
        loginLocation: response.data.location,
      };

      dispatch(login(loginPayload));

      const currentTime = new Date().getHours();
      const welcomeMsg =
        currentTime >= 5 && currentTime < 12
          ? "Good morning! Welcome to Marine Discharge"
          : currentTime >= 12 && currentTime < 18
            ? "Good afternoon! Welcome to Marine Discharge"
            : "Good evening! Welcome to Marine Discharge";

      showSuccessToast(welcomeMsg);
      navigation.navigate("HomeScreen");
    } else {
      // Non-200 (wrong password / wrong captcha / server error)
      await resetCredentialsAndCaptcha();
    }
  } catch (error) {
    // commonAPICall swallows errors and returns {status: 9999} on network
    // failures, so we mostly land in the `else` branch above. But if the
    // error still bubbles up, handle it here too.
    if (error?.response) {
      showErrorToast(
        error.response?.data?.message || "Please enter valid credentials",
      );
    } else {
      showErrorToast(error?.message || "Something went wrong");
    }
    await resetCredentialsAndCaptcha();
  } finally {
    setLoading(false);
  }
}

/**
 * Clears password + captcha fields and fetches a fresh captcha.
 * Call this after ANY failed login attempt.
 */
const resetCredentialsAndCaptcha = async () => {
  formik.setFieldValue("password", "");
  formik.setFieldValue("captcha", "");
  formik.setFieldTouched("password", false);
  formik.setFieldTouched("captcha", false);
  await generateCaptcha();
};

const generateCaptcha = async () => {
  try {
    setCaptchaLoading(true);
    const response = await commonAPICall(
      GENERATE_CAPTCHA,
      {},
      "get",
      dispatch,
    );
    setCaptchaImage(response?.data?.captcha || "");
    setStoredCaptchaId(response?.data?.captchaId || "");
  } catch (error) {
    console.log(
      "CAPTCHA ERROR RESPONSE:",
      JSON.stringify(error?.response?.data, null, 2),
    );
    setCaptchaImage("");
    setStoredCaptchaId("");
  } finally {
    setCaptchaLoading(false);
  }
};

  // FIXED: wait for status resolution before hitting the API
  useEffect(() => {
    if (statusResolved) {
      generateCaptcha();
    }
  }, [statusResolved]);

  const callHelpline = () => {
    Linking.openURL(HELPLINE_TEL).catch(() =>
      showErrorToast("Unable to open the dialer"),
    );
  };

  return (
    <ImageBackground
      source={require("../../assets/mainbg.png")}
      style={styles.background}
      resizeMode="cover"
    >
      <StatusBar barStyle="dark-content" backgroundColor="#EAF7E9" />

      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 64 : 20}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContainer}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.loginCard}>
            {/* Username */}
            <View style={styles.fieldBlock}>
              <View
                style={[
                  styles.inputWrapper,
                  formik.touched.username &&
                    formik.errors.username &&
                    styles.inputWrapperError,
                ]}
              >
                <Ionicons name="person-outline" size={20} color="#176B45" />
                <TextInput
                  placeholder="Username"
                  placeholderTextColor="#94A3B8"
                  style={styles.input}
                  value={formik.values.username}
                  onChangeText={formik.handleChange("username")}
                  onBlur={formik.handleBlur("username")}
                  maxLength={18}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                />
              </View>
              {formik.touched.username && formik.errors.username && (
                <Text style={styles.errorText}>{formik.errors.username}</Text>
              )}
            </View>

            {/* Password */}
            <View style={styles.fieldBlock}>
              <View
                style={[
                  styles.inputWrapper,
                  formik.touched.password &&
                    formik.errors.password &&
                    styles.inputWrapperError,
                ]}
              >
                <Ionicons
                  name="lock-closed-outline"
                  size={20}
                  color="#176B45"
                />
                <TextInput
                  placeholder="Password"
                  placeholderTextColor="#94A3B8"
                  style={styles.input}
                  value={formik.values.password}
                  onChangeText={formik.handleChange("password")}
                  onBlur={formik.handleBlur("password")}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="done"
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeButton}
                >
                  <Ionicons
                    name={showPassword ? "eye-outline" : "eye-off-outline"}
                    size={22}
                    color="#64748B"
                  />
                </TouchableOpacity>
              </View>
              {formik.touched.password && formik.errors.password && (
                <Text style={styles.errorText}>{formik.errors.password}</Text>
              )}
            </View>

            {/* CAPTCHA */}
            <View style={styles.fieldBlock}>
              <View style={styles.captchaRow}>
                <View
                  style={[
                    styles.captchaInputWrapper,
                    formik.touched.captcha &&
                      formik.errors.captcha &&
                      styles.inputWrapperError,
                  ]}
                >
                  <TextInput
                    placeholder="Enter Captcha"
                    placeholderTextColor="#94A3B8"
                    style={styles.input}
                    value={formik.values.captcha}
                    onChangeText={formik.handleChange("captcha")}
                    onBlur={formik.handleBlur("captcha")}
                    maxLength={6}
                    autoCapitalize="characters"
                    autoCorrect={false}
                  />
                </View>

                <View style={styles.captchaBox}>
                  {captchaLoading ? (
                    <ActivityIndicator size="small" color="#176B45" />
                  ) : captchaImage ? (
                    <Image
                      source={{ uri: captchaImage }}
                      style={styles.captchaImage}
                      resizeMode="contain"
                    />
                  ) : (
                    <Text style={styles.captchaPlaceholderText}>Captcha</Text>
                  )}
                </View>

                <TouchableOpacity
                  onPress={generateCaptcha}
                  style={styles.refreshBtn}
                  activeOpacity={0.8}
                  disabled={captchaLoading}
                >
                  <Ionicons name="refresh-circle" size={34} color="#16834B" />
                </TouchableOpacity>
              </View>
              {formik.touched.captcha && formik.errors.captcha && (
                <Text style={styles.errorText}>{formik.errors.captcha}</Text>
              )}
            </View>

            {/* Login Button */}
            <TouchableOpacity
              style={[styles.loginButton, loading && styles.disabledButton]}
              onPress={formik.handleSubmit}
              disabled={loading}
              activeOpacity={0.85}
            >
              <Text style={styles.loginText}>
                {loading ? "PLEASE WAIT..." : "SIGN IN"}
              </Text>
              <Ionicons name="arrow-forward" size={22} color="#FFFFFF" />
            </TouchableOpacity>

            {/* Navigation buttons */}
            <View style={styles.divider}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>
                or continue without login
              </Text>
              <View style={styles.dividerLine} />
            </View>

           <View style={styles.navRow}>
  <TouchableOpacity
    style={styles.navBtn}
    activeOpacity={0.85}
    onPress={() => navigation.navigate("VolunteerRegistration")}
  >
    {/* <Ionicons name="person-add-outline" size={26} color="#fff" /> */}

    <View style={{ flex: 1 ,padding:2,display:"flex",justifyContent:"center",alignItems:"center"}}>
      <Text style={styles.navTitle}>Volunteer Registration</Text>
    </View>

    {/* <Ionicons name="chevron-forward" size={18} color="#fff" /> */}
  </TouchableOpacity>

  <TouchableOpacity
    style={styles.navBtn}
    activeOpacity={0.85}
    onPress={() => navigation.navigate("IncidentReporting")}
  >
    {/* <Ionicons name="alert-circle-outline" size={26} color="#fff" /> */}

    <View style={{ flex: 1 ,padding:5,display:"flex",justifyContent:"center",alignItems:"center"}}>
      <Text style={styles.navTitle}>Incident Reporting</Text>
    </View>

    {/* <Ionicons name="chevron-forward" size={18} color="#fff" /> */}
  </TouchableOpacity>

</View>

<View style={styles.navRow}>
  <TouchableOpacity
    style={styles.navBtn}
    activeOpacity={0.85}
    onPress={() => navigation.navigate("wildlifecompensation")}
  >
    {/* <Ionicons name="alert-circle-outline" size={26} color="#fff" /> */}

    <View style={{ flex: 1 ,padding:5,display:"flex",justifyContent:"center",alignItems:"center"}}>
      <Text style={styles.navTitle}>Human Wildlife Compensation</Text>
    </View>

    {/* <Ionicons name="chevron-forward" size={18} color="#fff" /> */}
  </TouchableOpacity>
</View>

            {/* Helpline */}
            <TouchableOpacity
              style={styles.helpline}
              activeOpacity={0.85}
              onPress={callHelpline}
            >
              <View style={styles.helplineIcon}>
                <Ionicons name="call" size={18} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.helplineLabel}>Helpline (Toll Free)</Text>
                <Text style={styles.helplineNumber}>{HELPLINE_DISPLAY}</Text>
              </View>
              <Text style={styles.helplineCall}>Call</Text>
            </TouchableOpacity>
            <Text style={{ color: "green", fontSize: 15, fontWeight: "bold",textAlign:"center",marginTop:"10" }}>
  {!status ? "Dev" : "Prod"}
</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
}

export default Home;

const styles = StyleSheet.create({
  background: { flex: 1, width: "100%", height: "100%" },
  flexOne: { flex: 1 },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 22,
    paddingTop: 300,
    paddingBottom: 35,
  },
  loginCard: {
    backgroundColor: "rgba(255,255,255,0.70)",
    borderRadius: 28,
    padding: 22,
    borderWidth: 1,
    borderColor: "#FFFFFF",
    elevation: 10,
    shadowColor: "#14532D",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
  },
  fieldBlock: { marginBottom: 10 },
  inputWrapper: {
    minHeight: 58,
    borderWidth: 1,
    borderColor: "#CBD5D1",
    borderRadius: 15,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 15,
    gap: 12,
  },
  input: { flex: 1, height: "100%", fontSize: 16, color: "#1F2937" },
  eyeButton: { padding: 5 },
  captchaRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  captchaInputWrapper: {
    flex: 1.1,
    height: 55,
    borderWidth: 1,
    borderColor: "#CBD5D1",
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 10,
  },
  captchaBox: {
    flex: 0.9,
    height: 55,
    backgroundColor: "#E5F5E9",
    borderWidth: 1,
    borderColor: "#A7D7B5",
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  captchaImage: { width: "100%", height: "100%" },
  captchaPlaceholderText: {
    color: "#94A3B8",
    fontWeight: "600",
    fontSize: 13,
  },
  refreshBtn: {
    width: 38,
    height: 55,
    justifyContent: "center",
    alignItems: "center",
  },
  inputWrapperError: { borderColor: "#DC2626", backgroundColor: "#FEF2F2" },
  loginButton: {
    height: 58,
    backgroundColor: "#087B4A",
    borderRadius: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
    elevation: 5,
    shadowColor: "#065F46",
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  loginText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "bold",
    letterSpacing: 1,
  },
  disabledButton: { opacity: 0.6 },
  errorText: {
    color: "#DC2626",
    fontSize: 12,
    marginTop: 5,
    marginLeft: 5,
  },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 18,
    gap: 10,
  },
  dividerLine: { flex: 1, height: 1, backgroundColor: "#CBD5D1" },
  dividerText: {
    fontSize: 11,
    color: "#64748B",
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  navBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#ffffff",
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#CBD5D1",
    paddingVertical: 12,
    paddingHorizontal: 10,
    minHeight: 55,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: GREEN.border,
  },
  navTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: GREEN.text,
    textAlign: "center",
  },
  helpline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 18,
    backgroundColor: GREEN.soft,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: GREEN.border,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  helplineIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: GREEN.leaf,
    alignItems: "center",
    justifyContent: "center",
  },
  helplineLabel: { fontSize: 11, color: GREEN.muted, fontWeight: "700" },
  helplineNumber: {
    fontSize: 16,
    color: GREEN.deep,
    fontWeight: "800",
    letterSpacing: 0.5,
    marginTop: 1,
  },
  helplineCall: {
    fontSize: 12,
    fontWeight: "800",
    color: "#fff",
    backgroundColor: GREEN.leaf,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    overflow: "hidden",
  },
navIcon: {
  width: 42,
  height: 42,
  borderRadius: 12,
  alignItems: "center",
  justifyContent: "center",
},



navSub: {
  fontSize: 10,
  color: GREEN.muted,
  marginTop: 4,
},

navRow: {
  flexDirection: "row",
  gap: 10,
  alignItems: "stretch",
},

navBtn: {
  flex: 1,
  backgroundColor: "#087B4A",
  borderRadius: 10,
  paddingVertical: 4,
  paddingHorizontal: 10,
  minHeight: 30,
  justifyContent: "center",
  alignItems: "center",
  borderWidth: 1,
  borderColor: GREEN.border,
  color: "#fff",
},

navTitle: {
  fontSize: 12,
  fontWeight: "800",
  color: "#FFFFFF",
  textAlign: "center",
},
});