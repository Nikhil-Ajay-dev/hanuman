import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  Modal,
  ScrollView,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { FormikProvider, useFormik, ErrorMessage } from "formik";
import * as Yup from "yup";
import { useDispatch } from "react-redux";
import { hideModal } from "../actions";
import {
  commonAPICall,
  CONTEXT_HEADING,
  IMG_DOWNLOAD_URL,
  VERIFYVOLUNTEER,
  VOLUNTEERGET,
} from "../utils/utils";

/* ---------- Theme ---------- */
const GREEN = {
  deep: "#1B5E20",
  leaf: "#2E7D32",
  mid: "#43A047",
  soft: "#E8F5E9",
  pale: "#F1F8E9",
  border: "#A5D6A7",
  text: "#0F3D14",
  muted: "#5B7A5E",
  page: "#F4FAF5",
  danger: "#C62828",
  warning: "#EF6C00",
  success: "#2E7D32",
  mint: "#A5D6A7",
  ink: "#0F3D14",
};

const PAGE_SIZE = 15;

/* ---------- Small helpers ---------- */
function DetailRow({ label, value }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value ?? "—"}</Text>
    </View>
  );
}

function StatusPill({ status }) {
  const part = status?.split("-")?.[1].trim() || "UNKNOWN";
  const isSuccess = part === "VALID VOLUNTEER";
  return (
    <View
      style={[
        styles.statusPill,
        { backgroundColor: isSuccess ? GREEN.soft : "#FDECEA" },
      ]}
    >
      <Ionicons
        name={isSuccess ? "checkmark-circle" : "close-circle"}
        size={12}
        color={isSuccess ? GREEN.success : GREEN.danger}
      />
      <Text
        style={[
          styles.statusText,
          { color: isSuccess ? GREEN.success : GREEN.danger },
        ]}
      >
        {part}
      </Text>
    </View>
  );
}

function PillSelector({ options, value, onChange, error }) {
  return (
    <View>
      <View style={styles.pillRow}>
        {options.map((opt) => {
          const active = value === opt.value;
          return (
            <TouchableOpacity
              key={opt.value}
              onPress={() => onChange(opt.value)}
              activeOpacity={0.8}
              style={[styles.pill, active && styles.pillActive]}
            >
              <Text
                style={[styles.pillText, active && styles.pillTextActive]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      {!!error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

/* ---------- Main Screen ---------- */
function VolunteerRegistrationVerification({ navigation }) {
  const dispatch = useDispatch();

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showVerificationModal, setShowVerificationModal] = useState(false);
  const [selectedVolunteer, setSelectedVolunteer] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);

  /* ---------- API ---------- */
  const getdetailsVoluntter = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const response = await commonAPICall(VOLUNTEERGET, {}, "get", dispatch);
      if (response.status === 200) {
        const d = response.data.Volunteer_Registration_Details;
        setData(Array.isArray(d) ? d : []);
        setCurrentPage(1); // reset to first page on refresh
      }
    } catch (e) {
      console.warn("getdetailsVoluntter error", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    getdetailsVoluntter();
  }, [getdetailsVoluntter]);

  /* ---------- Pagination ---------- */
  const totalPages = Math.max(1, Math.ceil(data.length / PAGE_SIZE));

  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return data.slice(start, start + PAGE_SIZE);
  }, [data, currentPage]);

  const startIndex = data.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(currentPage * PAGE_SIZE, data.length);

  const goToPage = (page) => {
    const clamped = Math.min(Math.max(1, page), totalPages);
    setCurrentPage(clamped);
  };

  /* 3-number window keeps the row compact */
  const pageWindow = useMemo(() => {
    const windowSize = 3;
    if (totalPages <= windowSize) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    let start = Math.max(1, currentPage - Math.floor(windowSize / 2));
    let end = start + windowSize - 1;
    if (end > totalPages) {
      end = totalPages;
      start = end - windowSize + 1;
    }
    const pages = [];
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }, [currentPage, totalPages]);

  /* ---------- Form ---------- */
  const validationSchema = Yup.object({
    residenceVerified: Yup.string().required("Please verify local residence"),
    recommendation: Yup.string().required("Please select a recommendation"),
    communityRating: Yup.string().required("Please provide community feedback"),
    remarks: Yup.string()
      .min(10, "Remarks must be at least 10 characters")
      .required("Remarks are required"),
  });

  const SubmitVerification = async () => {
    if (!selectedVolunteer) return;
    const payload = {
      aadhaar: selectedVolunteer.aadhaar,
      residenceVerified: formik.values.residenceVerified === "true",
      recommendation: formik.values.recommendation,
      communityRating: formik.values.communityRating,
      remarks: formik.values.remarks,
      vajraId: selectedVolunteer.vajraid || selectedVolunteer.vajraId,
    };
    try {
      const response = await commonAPICall(
        VERIFYVOLUNTEER,
        payload,
        "post",
        dispatch,
      );
      if (response.status === 200) {
        closeModal();
        getdetailsVoluntter();
      } else {
        Alert.alert("Failed", "Verification could not be saved.");
      }
    } catch (e) {
      Alert.alert("Error", "Something went wrong. Please try again.");
    }
  };

  const formik = useFormik({
    initialValues: {
      residenceVerified: "",
      recommendation: "",
      communityRating: "",
      remarks: "",
    },
    validationSchema,
    onSubmit: SubmitVerification,
  });

  const openVerify = (item) => {
    setSelectedVolunteer(item);
    setShowVerificationModal(true);
  };

  const closeModal = () => {
    setShowVerificationModal(false);
    formik.resetForm();
  };

  /* ---------- Parse JSON safely ---------- */
  const parseJsonSafe = (str) => {
    if (!str) return [];
    try {
      return typeof str === "string" ? JSON.parse(str) : str;
    } catch {
      return [];
    }
  };

  const priorExperience = selectedVolunteer
    ? parseJsonSafe(selectedVolunteer.prior_experience)
    : [];
  const volunteerInvolvements = selectedVolunteer
    ? parseJsonSafe(selectedVolunteer.volunteer_involvements)
    : [];
  const otherInvolvement = selectedVolunteer?.other_volunteer_involvement;
  const hasOtherInvolvement =
    otherInvolvement != null && String(otherInvolvement).trim() !== "";

  /* ---------- Render item ---------- */
  const renderItem = ({ item, index }) => {
    const isPending = item.verification_status === "PENDING AT FRO";
    const genderIcon =
      item.gender?.toLowerCase() === "female"
        ? "female"
        : item.gender?.toLowerCase() === "male"
        ? "male"
        : "person";

    return (
      <View style={styles.card}>
        {/* Left accent bar */}
        <View
          style={[
            styles.cardAccent,
            {
              backgroundColor: isPending ? GREEN.warning : GREEN.leaf,
            },
          ]}
        />

        <View style={styles.cardInner}>
          {/* Top: avatar + info */}
          <View style={styles.cardTop}>
            <View style={styles.avatarRing}>
              <Image
                source={{ uri: item.volunteer_photo }}
                style={styles.thumb}
              />
            </View>

            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.name} numberOfLines={1}>
                {item.applicant_name}
              </Text>

              <View style={styles.metaRow}>
                <View style={styles.metaPill}>
                  <Ionicons name={genderIcon} size={11} color={GREEN.leaf} />
                  <Text style={styles.metaPillText}>{item.gender || "—"}</Text>
                </View>
                <View style={styles.metaPill}>
                  <Ionicons
                    name="calendar-outline"
                    size={11}
                    color={GREEN.leaf}
                  />
                  <Text style={styles.metaPillText}>
                    {item.date_of_birth_formatted || "—"}
                  </Text>
                </View>
              </View>

              <View style={styles.aadhaarRow}>
                <Ionicons name="card-outline" size={13} color={GREEN.muted} />
                <Text style={styles.aadhaarText}>{item.aadhaar || "—"}</Text>
              </View>
            </View>
          </View>

          {/* Divider */}
          <View style={styles.cardDivider} />

          {/* Footer: status / action */}
          <View style={styles.cardFooter}>
            {item.vajraid ? (
              <View style={styles.vajraPill}>
                <Ionicons
                  name="shield-outline"
                  size={11}
                  color={GREEN.deep}
                />
                <Text style={styles.vajraText}>{item.vajraid}</Text>
              </View>
            ) : (
              <View />
            )}

            {isPending ? (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: GREEN.warning }]}
                onPress={() => openVerify(item)}
                activeOpacity={0.85}
              >
                <Ionicons
                  name="checkmark-circle-outline"
                  size={15}
                  color="#fff"
                />
                <Text style={styles.actionText}>Verify</Text>
              </TouchableOpacity>
            ) : (
              <StatusPill status={item.verification_status} />
            )}
          </View>
        </View>
      </View>
    );
  };

  /* ---------- Pagination (single row) ---------- */
  const renderPagination = () => {
    if (data.length <= PAGE_SIZE) return null;

    const canPrev = currentPage > 1;
    const canNext = currentPage < totalPages;

    return (
      <View style={styles.paginationWrap}>
        <View style={styles.paginationRow}>
          {/* Prev */}
          <TouchableOpacity
            style={[styles.pageNavBtn, !canPrev && styles.pageNavBtnDisabled]}
            disabled={!canPrev}
            onPress={() => goToPage(currentPage - 1)}
            activeOpacity={0.8}
          >
            <Ionicons
              name="chevron-back"
              size={14}
              color={canPrev ? "#fff" : GREEN.muted}
            />
          </TouchableOpacity>

          {/* Info */}
          <Text style={styles.paginationInfo} numberOfLines={1}>
            {startIndex}–{endIndex} of {data.length}
          </Text>

          {/* Page chips */}
          <View style={styles.pageNumbersRow}>
            {pageWindow[0] > 1 && (
              <>
                <TouchableOpacity
                  style={styles.pageBtn}
                  onPress={() => goToPage(1)}
                >
                  <Text style={styles.pageBtnText}>1</Text>
                </TouchableOpacity>
                {pageWindow[0] > 2 && (
                  <Text style={styles.pageEllipsis}>…</Text>
                )}
              </>
            )}

            {pageWindow.map((p) => {
              const active = p === currentPage;
              return (
                <TouchableOpacity
                  key={p}
                  style={[styles.pageBtn, active && styles.pageBtnActive]}
                  onPress={() => goToPage(p)}
                  activeOpacity={0.85}
                >
                  <Text
                    style={[
                      styles.pageBtnText,
                      active && styles.pageBtnTextActive,
                    ]}
                  >
                    {p}
                  </Text>
                </TouchableOpacity>
              );
            })}

            {pageWindow[pageWindow.length - 1] < totalPages && (
              <>
                {pageWindow[pageWindow.length - 1] < totalPages - 1 && (
                  <Text style={styles.pageEllipsis}>…</Text>
                )}
                <TouchableOpacity
                  style={styles.pageBtn}
                  onPress={() => goToPage(totalPages)}
                >
                  <Text style={styles.pageBtnText}>{totalPages}</Text>
                </TouchableOpacity>
              </>
            )}
          </View>

          {/* Next */}
          <TouchableOpacity
            style={[styles.pageNavBtn, !canNext && styles.pageNavBtnDisabled]}
            disabled={!canNext}
            onPress={() => goToPage(currentPage + 1)}
            activeOpacity={0.8}
          >
            <Ionicons
              name="chevron-forward"
              size={14}
              color={canNext ? "#fff" : GREEN.muted}
            />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      {/* ---- CARD-STYLE HEADER ---- */}
      <View style={styles.headerWrap}>
        <View style={styles.headerCard}>
          <View style={styles.headerIconBadge}>
            <Ionicons name="shield-checkmark" size={20} color="#fff" />
          </View>

          <View style={styles.headerTextWrap}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              Beat Officer Verification
            </Text>
            <Text style={styles.headerSub} numberOfLines={1}>
              {CONTEXT_HEADING}
            </Text>
          </View>

          <View style={styles.headerDot} />
        </View>
      </View>

      {/* List */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={GREEN.leaf} />
        </View>
      ) : data.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="document-outline" size={42} color={GREEN.muted} />
          <Text style={styles.emptyText}>No volunteers to verify</Text>
        </View>
      ) : (
        <FlatList
          data={paginatedData}
          keyExtractor={(_, i) => String((currentPage - 1) * PAGE_SIZE + i)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          ListFooterComponent={renderPagination}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => getdetailsVoluntter(true)}
              colors={[GREEN.leaf]}
              tintColor={GREEN.leaf}
            />
          }
        />
      )}

      {/* ---------- VERIFICATION MODAL ---------- */}
      <Modal
        visible={showVerificationModal}
        animationType="slide"
        transparent
        onRequestClose={closeModal}
      >
        <View style={styles.modalBackdrop}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={styles.modalSheet}
          >
            {/* Modal header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} numberOfLines={2}>
                {CONTEXT_HEADING} — Volunteer Verification
              </Text>
              <TouchableOpacity onPress={closeModal} style={styles.modalClose}>
                <Ionicons name="close" size={22} color="#fff" />
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={styles.modalBody}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {selectedVolunteer && (
                <>
                  {/* ----- Volunteer details ----- */}
                  <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                      <Ionicons name="person-outline" size={16} color="#fff" />
                      <Text style={styles.sectionHeaderText}>
                        Volunteer Registration Details
                      </Text>
                    </View>
                    <View style={styles.sectionBody}>
                      <View style={styles.profileRow}>
                        <Image
                          source={{
                            uri: selectedVolunteer.volunteer_photo,
                          }}
                          style={styles.profilePhoto}
                        />
                        <View style={{ flex: 1, marginLeft: 12 }}>
                          <Text style={styles.profileName}>
                            {selectedVolunteer.applicant_name}
                          </Text>
                          <Text style={styles.profileVajra}>
                            {selectedVolunteer.vajraid}
                          </Text>
                        </View>
                      </View>

                      <DetailRow
                        label="Gender"
                        value={selectedVolunteer.gender}
                      />
                      <DetailRow
                        label="Aadhaar"
                        value={selectedVolunteer.aadhaar}
                      />
                      <DetailRow
                        label="Date of Birth"
                        value={selectedVolunteer.date_of_birth_formatted}
                      />
                      <DetailRow
                        label="Mobile No"
                        value={selectedVolunteer.mobile_no}
                      />
                      <DetailRow
                        label="District"
                        value={selectedVolunteer.district}
                      />
                      <DetailRow
                        label="Mandal"
                        value={selectedVolunteer.mandal}
                      />
                      <DetailRow
                        label="Village"
                        value={selectedVolunteer.village}
                      />
                      <DetailRow
                        label="Street"
                        value={selectedVolunteer.street || "—"}
                      />
                      <DetailRow
                        label="Landmark"
                        value={selectedVolunteer.landmark || "—"}
                      />
                      <DetailRow
                        label="Survey / House No"
                        value={selectedVolunteer.survey_or_house_no}
                      />
                      <DetailRow
                        label="Pin Code"
                        value={selectedVolunteer.pin_code}
                      />

                      <View style={styles.chipRow}>
                        <Chip
                          label="Physical Fitness"
                          on={!!selectedVolunteer.physical_fitness}
                        />
                        <Chip
                          label="Field Duty"
                          on={!!selectedVolunteer.field_duty}
                        />
                        <Chip
                          label="Background Consent"
                          on={!!selectedVolunteer.background_consent}
                        />
                      </View>

                      <DetailRow
                        label="Prior Experience"
                        value={
                          priorExperience.length > 0
                            ? priorExperience
                                .map((e) => e.experience_name)
                                .join(", ")
                            : "—"
                        }
                      />
                      <DetailRow
                        label="Volunteer Involvements"
                        value={
                          volunteerInvolvements.length > 0
                            ? volunteerInvolvements
                                .map((v) => v.activity_name)
                                .join(", ")
                            : "—"
                        }
                      />
                      {hasOtherInvolvement && (
                        <DetailRow
                          label="Other Volunteer Involvement"
                          value={otherInvolvement}
                        />
                      )}
                    </View>
                  </View>

                  {/* ----- Verification form ----- */}
                  <FormikProvider value={formik}>
                    <View style={styles.section}>
                      <View style={styles.sectionHeader}>
                        <Ionicons
                          name="shield-checkmark-outline"
                          size={16}
                          color="#fff"
                        />
                        <Text style={styles.sectionHeaderText}>
                          Beat Officer Verification Form
                        </Text>
                      </View>
                      <View style={styles.sectionBody}>
                        {/* Residence */}
                        <Text style={styles.fieldLabel}>
                          Local Residence Verified *
                        </Text>
                        <PillSelector
                          options={[
                            { label: "Yes", value: "true" },
                            { label: "No", value: "false" },
                          ]}
                          value={formik.values.residenceVerified}
                          onChange={(v) =>
                            formik.setFieldValue("residenceVerified", v)
                          }
                          error={
                            formik.touched.residenceVerified &&
                            formik.errors.residenceVerified
                          }
                        />

                        {/* Community */}
                        <Text style={[styles.fieldLabel, { marginTop: 14 }]}>
                          Community Feedback *
                        </Text>
                        <PillSelector
                          options={[
                            { label: "Excellent", value: "EXCELLENT" },
                            { label: "Satisfactory", value: "SATISFIED" },
                            {
                              label: "Not Satisfactory",
                              value: "NOT SATISFIED",
                            },
                          ]}
                          value={formik.values.communityRating}
                          onChange={(v) =>
                            formik.setFieldValue("communityRating", v)
                          }
                          error={
                            formik.touched.communityRating &&
                            formik.errors.communityRating
                          }
                        />

                        {/* Recommendation */}
                        <Text style={[styles.fieldLabel, { marginTop: 14 }]}>
                          Recommendation *
                        </Text>
                        <PillSelector
                          options={[
                            { label: "Recommended", value: "RECOMMENDED" },
                            {
                              label: "Not Recommended",
                              value: "NOT RECOMMENDED",
                            },
                          ]}
                          value={formik.values.recommendation}
                          onChange={(v) =>
                            formik.setFieldValue("recommendation", v)
                          }
                          error={
                            formik.touched.recommendation &&
                            formik.errors.recommendation
                          }
                        />

                        {/* Remarks */}
                        <Text style={[styles.fieldLabel, { marginTop: 14 }]}>
                          Remarks *
                        </Text>
                        <TextInput
                          style={styles.textArea}
                          multiline
                          numberOfLines={4}
                          placeholder="Enter detailed remarks"
                          placeholderTextColor="#94A3B8"
                          value={formik.values.remarks}
                          onChangeText={formik.handleChange("remarks")}
                          onBlur={formik.handleBlur("remarks")}
                        />
                        {formik.touched.remarks && formik.errors.remarks && (
                          <Text style={styles.errorText}>
                            {formik.errors.remarks}
                          </Text>
                        )}
                      </View>
                    </View>
                  </FormikProvider>
                </>
              )}
            </ScrollView>

            {/* Sticky footer */}
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.footerBtn, styles.footerBtnSecondary]}
                onPress={closeModal}
              >
                <Text style={styles.footerBtnSecondaryText}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.footerBtn, styles.footerBtnPrimary]}
                onPress={formik.handleSubmit}
              >
                <Ionicons name="save-outline" size={16} color="#fff" />
                <Text style={styles.footerBtnPrimaryText}>
                  Save Verification
                </Text>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function Chip({ label, on }) {
  return (
    <View
      style={[
        styles.chip,
        { backgroundColor: on ? GREEN.soft : "#F1F5F9" },
      ]}
    >
      <Ionicons
        name={on ? "checkmark-circle" : "close-circle"}
        size={14}
        color={on ? GREEN.success : GREEN.danger}
      />
      <Text
        style={[styles.chipText, { color: on ? GREEN.success : GREEN.danger }]}
      >
        {label}
      </Text>
    </View>
  );
}

export default VolunteerRegistrationVerification;

/* ---------- Styles ---------- */
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: GREEN.page },

  /* ========= HEADER ========= */
  headerWrap: {
    backgroundColor: GREEN.page,
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 10,
  },
  headerCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: GREEN.deep,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    shadowColor: GREEN.ink,
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
    gap: 10,
  },
  headerIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: GREEN.leaf,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: GREEN.mid,
  },
  headerTextWrap: {
    flex: 1,
    justifyContent: "center",
  },
  headerTitle: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  headerSub: {
    color: GREEN.mint,
    fontSize: 10,
    fontWeight: "600",
    marginTop: 1,
    letterSpacing: 0.2,
  },
  headerDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: GREEN.mid,
    marginRight: 4,
  },

  /* ========= LIST ========= */
  listContent: { padding: 14, paddingBottom: 30 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
  emptyText: { color: GREEN.muted, fontSize: 13, fontWeight: "600" },

  /* ========= CARD ========= */
  card: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: GREEN.border,
    marginBottom: 14,
    overflow: "hidden",
    shadowColor: GREEN.ink,
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  cardAccent: {
    width: 5,
  },
  cardInner: {
    flex: 1,
    padding: 12,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
  },

  avatarRing: {
    width: 64,
    height: 80,
    borderRadius: 14,
    padding: 2,
    backgroundColor: GREEN.soft,
    borderWidth: 1.5,
    borderColor: GREEN.border,
    alignItems: "center",
    justifyContent: "center",
  },
  thumb: {
    width: "100%",
    height: "100%",
    borderRadius: 12,
    backgroundColor: GREEN.soft,
  },

  name: {
    fontSize: 15,
    fontWeight: "800",
    color: GREEN.text,
    letterSpacing: 0.2,
  },

  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 6,
  },
  metaPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: GREEN.pale,
    borderWidth: 1,
    borderColor: GREEN.border,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
  },
  metaPillText: {
    fontSize: 10,
    fontWeight: "700",
    color: GREEN.deep,
  },

  aadhaarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 7,
  },
  aadhaarText: {
    fontSize: 11,
    fontWeight: "700",
    color: GREEN.muted,
    letterSpacing: 0.5,
  },

  cardDivider: {
    height: 1,
    backgroundColor: GREEN.soft,
    marginVertical: 10,
  },

  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  vajraPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: GREEN.soft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: GREEN.border,
  },
  vajraText: {
    fontSize: 10,
    fontWeight: "800",
    color: GREEN.deep,
    letterSpacing: 0.3,
  },

  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    shadowColor: GREEN.warning,
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  actionText: { color: "#fff", fontSize: 12, fontWeight: "800" },

  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  statusText: { fontSize: 10, fontWeight: "800" },

  /* ========= PAGINATION (single row) ========= */
  paginationWrap: {
    marginTop: 6,
    marginBottom: 4,
  },
  paginationRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  paginationInfo: {
    fontSize: 10,
    fontWeight: "700",
    color: GREEN.muted,
    letterSpacing: 0.1,
    flexShrink: 1,
  },
  pageNumbersRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    flex: 1,
  },
  pageNavBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: GREEN.leaf,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: GREEN.ink,
    shadowOpacity: 0.2,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  pageNavBtnDisabled: {
    backgroundColor: "#E2E8F0",
    shadowOpacity: 0,
    elevation: 0,
  },
  pageNavText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "800",
  },
  pageBtn: {
    minWidth: 28,
    height: 28,
    paddingHorizontal: 4,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: GREEN.border,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  pageBtnActive: {
    backgroundColor: GREEN.deep,
    borderColor: GREEN.deep,
    shadowColor: GREEN.ink,
    shadowOpacity: 0.25,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  pageBtnText: {
    fontSize: 11,
    fontWeight: "800",
    color: GREEN.deep,
  },
  pageBtnTextActive: { color: "#fff" },
  pageEllipsis: {
    fontSize: 11,
    fontWeight: "800",
    color: GREEN.muted,
    paddingHorizontal: 1,
  },

  /* ========= MODAL ========= */
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    height: "92%",
    backgroundColor: GREEN.page,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    overflow: "hidden",
  },
  modalHeader: {
    backgroundColor: GREEN.deep,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalTitle: { color: "#fff", fontSize: 14, fontWeight: "700", flex: 1 },
  modalClose: { padding: 4 },

  modalBody: { padding: 14, paddingBottom: 30 },

  section: {
    backgroundColor: "#fff",
    borderRadius: 14,
    overflow: "hidden",
    marginBottom: 14,
    borderWidth: 1,
    borderColor: GREEN.border,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: GREEN.leaf,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  sectionHeaderText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  sectionBody: { padding: 12 },

  profileRow: { flexDirection: "row", alignItems: "center", marginBottom: 10 },
  profilePhoto: {
    width: 72,
    height: 90,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: GREEN.border,
    backgroundColor: GREEN.soft,
  },
  profileName: { fontSize: 15, fontWeight: "800", color: GREEN.text },
  profileVajra: { fontSize: 12, color: GREEN.muted, marginTop: 2 },

  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 5,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E2E8F0",
  },
  detailLabel: { color: GREEN.muted, fontSize: 12, fontWeight: "600", flex: 1 },
  detailValue: {
    color: GREEN.text,
    fontSize: 12,
    fontWeight: "700",
    flex: 1,
    textAlign: "right",
  },

  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginVertical: 10,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  chipText: { fontSize: 11, fontWeight: "700" },

  fieldLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: GREEN.text,
    marginBottom: 6,
  },
  pillRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: GREEN.border,
    backgroundColor: "#fff",
  },
  pillActive: { backgroundColor: GREEN.leaf, borderColor: GREEN.leaf },
  pillText: { fontSize: 12, fontWeight: "700", color: GREEN.muted },
  pillTextActive: { color: "#fff" },

  textArea: {
    borderWidth: 1.5,
    borderColor: GREEN.border,
    borderRadius: 10,
    padding: 10,
    fontSize: 13,
    color: GREEN.text,
    textAlignVertical: "top",
    minHeight: 90,
    backgroundColor: "#fff",
  },
  errorText: {
    color: GREEN.danger,
    fontSize: 11,
    marginTop: 4,
    fontWeight: "600",
  },

  /* Footer */
  modalFooter: {
    flexDirection: "row",
    gap: 10,
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: GREEN.border,
    backgroundColor: "#fff",
  },
  footerBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 10,
  },
  footerBtnSecondary: {
    backgroundColor: "#E2E8F0",
  },
  footerBtnSecondaryText: { color: GREEN.text, fontWeight: "800", fontSize: 13 },
  footerBtnPrimary: { backgroundColor: GREEN.leaf },
  footerBtnPrimaryText: { color: "#fff", fontWeight: "800", fontSize: 13 },
});