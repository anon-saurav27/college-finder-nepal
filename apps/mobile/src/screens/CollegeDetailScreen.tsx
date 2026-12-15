import { CollegeActions } from './CollegeDiscovery';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MobileApiClient } from '../services/mobile-client';
import { MOBILE_THEME, formatFee } from '../theme/theme';

interface CollegeDetailScreenProps {
  client: MobileApiClient;
  collegeIdOrSlug: string;
  onBack: () => void;
  onOpenOffering: (offeringId: string) => void;
  onOpenUniversity: (universityIdOrSlug: string) => void;
}

const DEFAULT_BANNER =
  'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1200&q=85';

const PAGE_SIZE = 8;

export function CollegeDetailScreen({
  client,
  collegeIdOrSlug,
  onBack,
  onOpenOffering,
  onOpenUniversity,
}: CollegeDetailScreenProps) {
  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offeringQ, setOfferingQ] = useState('');
  const [offeringPage, setOfferingPage] = useState(1);

  // Community: Reviews, Q&A & 1-to-1 Chat
  const [communityTab, setCommunityTab] = useState<'reviews' | 'qa' | 'chat'>('reviews');
  const [reviewSummary, setReviewSummary] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [questions, setQuestions] = useState<any[]>([]);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [commMsg, setCommMsg] = useState<string | null>(null);
  const [commErr, setCommErr] = useState<string | null>(null);

  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revComment, setRevComment] = useState('');
  const [questionDraft, setQuestionDraft] = useState('');


  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setOfferingQ('');
    setOfferingPage(1);

    client
      .getCollegeDetail(collegeIdOrSlug)
      .then((d) => {
        if (!active) return;
        setDetail(d);
        if (d?.id) {
          void Promise.all([
            client.getCollegeReviews(d.id).catch(() => null),
            client.getCollegeQuestions(d.id).catch(() => []),
            client.currentUser
              ? client.getCollegeInquiryThreads(d.id).catch(() => null)
              : Promise.resolve(null),
          ]).then(([revRes, qRes, chatRes]) => {
            if (!active) return;
            if (revRes) {
              setReviewSummary(revRes.summary || null);
              setReviews(Array.isArray(revRes.reviews) ? revRes.reviews : []);
            }
            if (Array.isArray(qRes)) setQuestions(qRes);
            if (chatRes?.threads?.[0]?.messages) {
              setChatMessages(chatRes.threads[0].messages);
            } else {
              setChatMessages([]);
            }
          });
        }
      })
      .catch((err: any) => {
        if (active) setError(err?.message || 'Failed to load college details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [client, collegeIdOrSlug]);

  useEffect(() => {
    setOfferingPage(1);
  }, [offeringQ]);

  const offerings: any[] = useMemo(
    () => (Array.isArray(detail?.offerings) ? detail.offerings : []),
    [detail],
  );

  const filteredOfferings = useMemo(() => {
    const q = offeringQ.trim().toLowerCase();
    if (!q) return offerings;
    return offerings.filter((off) => {
      const name = String(off.program?.name || off.programName || '').toLowerCase();
      const code = String(off.program?.code || '').toLowerCase();
      const level = String(off.program?.levelName || '').toLowerCase();
      return name.includes(q) || code.includes(q) || level.includes(q);
    });
  }, [offerings, offeringQ]);

  const totalPages = Math.max(1, Math.ceil(filteredOfferings.length / PAGE_SIZE));
  const pagedOfferings = useMemo(
    () =>
      filteredOfferings.slice((offeringPage - 1) * PAGE_SIZE, offeringPage * PAGE_SIZE),
    [filteredOfferings, offeringPage],
  );

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={MOBILE_THEME.colors.primary} size="large" />
      </View>
    );
  }

  if (error || !detail) {
    return (
      <View style={styles.content}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Ionicons name="arrow-back" size={16} color={MOBILE_THEME.colors.primary} />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.errorText}>{error || 'College not found.'}</Text>
      </View>
    );
  }

  const gallery: any[] = Array.isArray(detail.galleryImages) ? detail.galleryImages : [];
  const accreditations: string[] = Array.isArray(detail.accreditations)
    ? detail.accreditations
    : [];
  const facilities: string[] = Array.isArray(detail.facilities) ? detail.facilities : [];
  const locationParts = [detail.cityName, detail.districtName, detail.provinceName].filter(Boolean);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.topActionRow}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Ionicons name="arrow-back" size={16} color={MOBILE_THEME.colors.primary} />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.shareChip}
          onPress={() =>
            void Share.share({
              title: detail.name,
              message: `${detail.name} — collegenepal://colleges/${detail.slug || detail.id}`,
            })
          }
        >
          <Ionicons name="share-social-outline" size={15} color={MOBILE_THEME.colors.primary} />
          <Text style={styles.shareChipText}>Share</Text>
        </TouchableOpacity>
      </View>

      {detail._fromOfflineCache && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>Viewing offline cached college profile.</Text>
        </View>
      )}

      {/* Hero Banner */}
      <View style={styles.heroCard}>
        <Image
          source={{ uri: detail.bannerUrl || DEFAULT_BANNER }}
          style={styles.heroImage}
          resizeMode="cover"
        />
        <View style={styles.heroOverlay} />
        <View style={styles.heroBody}>
          {detail.reviewSummary?.count > 0 && (
            <View style={styles.ratingBadge}>
              <Ionicons name="star" size={12} color="#FACC15" />
              <Text style={styles.ratingText}>
                {detail.reviewSummary.averageOverall} ({detail.reviewSummary.count})
              </Text>
            </View>
          )}
          <Text style={styles.heroTitle}>{detail.name}</Text>
          <Text style={styles.heroMeta}>
            {locationParts.join(' • ') || detail.address || 'Nepal'}
          </Text>
        </View>
      </View>

      {/* Affiliated University Card */}
      <CollegeActions key={detail.id} client={client} id={detail.id} slug={detail.slug} name={detail.name} />
      {(detail.universityName || detail.universityId) && (
        <TouchableOpacity
          style={styles.uniLinkCard}
          onPress={() => onOpenUniversity(detail.universitySlug || detail.universityId)}
        >
          <View style={styles.uniLinkLeft}>
            <View style={styles.uniIconWrap}>
              <Ionicons name="school-outline" size={20} color={MOBILE_THEME.colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.uniLabel}>Affiliated University</Text>
              <Text style={styles.uniName} numberOfLines={1}>
                {detail.universityName || 'View University'}
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color={MOBILE_THEME.colors.primary} />
        </TouchableOpacity>
      )}

      {/* Overview & Contact */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Campus Overview &amp; Contact</Text>
        {detail.description ? (
          <Text style={styles.bodyText}>{detail.description}</Text>
        ) : null}
        <View style={styles.infoList}>
          {detail.address && (
            <View style={styles.infoRow}>
              <Ionicons name="location-outline" size={15} color={MOBILE_THEME.colors.textMuted} />
              <Text style={styles.infoText}>{detail.address}</Text>
            </View>
          )}
          {detail.establishedYear && (
            <View style={styles.infoRow}>
              <Ionicons name="calendar-outline" size={15} color={MOBILE_THEME.colors.textMuted} />
              <Text style={styles.infoText}>Established {detail.establishedYear}</Text>
            </View>
          )}
          {detail.contactPhone && (
            <TouchableOpacity
              style={styles.infoRow}
              onPress={() => void Linking.openURL(`tel:${detail.contactPhone}`).catch(() => undefined)}
            >
              <Ionicons name="call-outline" size={15} color={MOBILE_THEME.colors.primary} />
              <Text style={styles.infoLink}>{detail.contactPhone}</Text>
            </TouchableOpacity>
          )}
          {detail.contactEmail && (
            <TouchableOpacity
              style={styles.infoRow}
              onPress={() => void Linking.openURL(`mailto:${detail.contactEmail}`).catch(() => undefined)}
            >
              <Ionicons name="mail-outline" size={15} color={MOBILE_THEME.colors.primary} />
              <Text style={styles.infoLink}>{detail.contactEmail}</Text>
            </TouchableOpacity>
          )}
          {detail.website && (
            <TouchableOpacity
              style={styles.infoRow}
              onPress={() => {
                const url = /^https?:\/\//i.test(detail.website)
                  ? detail.website
                  : `https://${detail.website}`;
                void Linking.openURL(url).catch(() => undefined);
              }}
            >
              <Ionicons name="globe-outline" size={15} color={MOBILE_THEME.colors.primary} />
              <Text style={styles.infoLink}>{detail.website}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Accreditations & Facilities */}
      {(accreditations.length > 0 || facilities.length > 0) && (
        <View style={styles.card}>
          {accreditations.length > 0 && (
            <View style={styles.chipBlock}>
              <Text style={styles.sectionTitle}>Accreditations</Text>
              <View style={styles.chipRow}>
                {accreditations.map((acc) => (
                  <View key={acc} style={styles.badgeChip}>
                    <Ionicons name="shield-checkmark-outline" size={12} color="#15803D" />
                    <Text style={styles.badgeChipText}>{acc}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
          {facilities.length > 0 && (
            <View style={styles.chipBlock}>
              <Text style={styles.sectionTitle}>Campus Facilities</Text>
              <View style={styles.chipRow}>
                {facilities.map((fac) => (
                  <View key={fac} style={styles.chip}>
                    <Text style={styles.chipText}>{fac}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>
      )}

      {/* Hostel Card */}
      {detail.hostel && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Hostel &amp; Accommodation</Text>
          {detail.hostel.isAvailable ? (
            <View style={styles.infoList}>
              <Text style={styles.bodyText}>
                {detail.hostel.boysAvailable ? 'Boys Hostel • ' : ''}
                {detail.hostel.girlsAvailable ? 'Girls Hostel • ' : ''}
                {detail.hostel.capacity ? `Capacity: ${detail.hostel.capacity} beds` : 'Available'}
              </Text>
              {detail.hostel.monthlyFee != null && (
                <Text style={styles.feeHighlight}>
                  Monthly Fee: NPR {Number(detail.hostel.monthlyFee).toLocaleString('en-IN')}
                </Text>
              )}
            </View>
          ) : (
            <Text style={styles.bodyText}>On-campus hostel currently unavailable.</Text>
          )}
        </View>
      )}

      {/* Gallery */}
      {gallery.length > 0 && (
        <View>
          <Text style={styles.sectionTitle}>Campus Gallery ({gallery.length})</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.galleryStrip}>
            {gallery.map((img, idx) => (
              <Image
                key={img.id || idx}
                source={{ uri: img.url || DEFAULT_BANNER }}
                style={styles.galleryImg}
                resizeMode="cover"
              />
            ))}
          </ScrollView>
        </View>
      )}

      {/* Offered Programs */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Offered Programs ({filteredOfferings.length})</Text>
        {offerings.length > 4 && (
          <View style={styles.searchWrap}>
            <Ionicons name="search-outline" size={15} color={MOBILE_THEME.colors.textMuted} />
            <TextInput
              value={offeringQ}
              onChangeText={setOfferingQ}
              placeholder="Filter offered programs..."
              placeholderTextColor={MOBILE_THEME.colors.textMuted}
              style={styles.searchInput}
            />
          </View>
        )}

        {pagedOfferings.length === 0 ? (
          <Text style={styles.bodyText}>No matching programs listed at this college.</Text>
        ) : (
          <View style={styles.offeringList}>
            {pagedOfferings.map((off) => (
              <TouchableOpacity
                key={off.id}
                style={styles.offeringRow}
                onPress={() => onOpenOffering(off.id)}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.offeringTitle}>
                    {off.program?.name || off.programName}
                  </Text>
                  <Text style={styles.offeringMeta}>
                    {off.program?.levelName || 'Degree'} • Seats: {off.seats} • {formatFee(off.feeStructure?.totalEstimatedFee ?? off.totalEstimatedFee)}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={17} color={MOBILE_THEME.colors.primary} />
              </TouchableOpacity>
            ))}
          </View>
        )}

        {totalPages > 1 && (
          <View style={styles.pagerRow}>
            <TouchableOpacity
              disabled={offeringPage <= 1}
              onPress={() => setOfferingPage((p) => Math.max(1, p - 1))}
              style={[styles.pageBtn, offeringPage <= 1 && styles.disabledBtn]}
            >
              <Text style={styles.pageBtnText}>Prev</Text>
            </TouchableOpacity>
            <Text style={styles.pagerMeta}>
              Page {offeringPage} / {totalPages}
            </Text>
            <TouchableOpacity
              disabled={offeringPage >= totalPages}
              onPress={() => setOfferingPage((p) => p + 1)}
              style={[styles.pageBtn, offeringPage >= totalPages && styles.disabledBtn]}
            >
              <Text style={styles.pageBtnText}>Next</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Campus Community: Verified Reviews, Q&A */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Student Community</Text>
        <View style={styles.commTabs}>
          {(
            [
              ['reviews', `Reviews (${reviews.length})`],
              ['qa', `Q&A (${questions.length})`],
              ['chat', `Chat (${chatMessages.length})`],
            ] as ['reviews' | 'qa' | 'chat', string][]
          ).map(([key, label]) => (
            <TouchableOpacity
              key={key}
              style={[styles.commTab, communityTab === key && styles.commTabActive]}
              onPress={() => {
                setCommMsg(null);
                setCommErr(null);
                setCommunityTab(key);
              }}
            >
              <Text style={[styles.commTabText, communityTab === key && styles.commTabTextActive]}>
                {label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {commMsg && <Text style={styles.commOkText}>{commMsg}</Text>}
        {commErr && <Text style={styles.errorText}>{commErr}</Text>}

        {communityTab === 'reviews' && (
          <View style={styles.commSection}>
            {reviewSummary && reviewSummary.count > 0 && (
              <Text style={styles.bodyText}>
                Overall {reviewSummary.averageOverall}/5 • Academics {reviewSummary.academics} • Placements{' '}
                {reviewSummary.placements} ({reviewSummary.count} reviews)
              </Text>
            )}
            {reviews.slice(0, 5).map((r) => (
              <View key={r.id} style={styles.commItem}>
                <View style={styles.commItemHead}>
                  <Text style={styles.commItemTitle}>{r.title}</Text>
                  <Text style={styles.commScore}>{r.overallRating}/5 ★</Text>
                </View>
                <Text style={styles.bodyText}>{r.comment}</Text>
                <Text style={styles.pagerMeta}>{r.authorName || 'Student'}</Text>
              </View>
            ))}

            <Text style={styles.fieldLabel}>Write a Review</Text>
            <View style={styles.chipRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity
                  key={star}
                  style={[styles.chip, revRating === star && styles.chipActive]}
                  onPress={() => setRevRating(star)}
                >
                  <Text style={[styles.chipText, revRating === star && styles.chipTextActive]}>
                    {star} ★
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              value={revTitle}
              onChangeText={setRevTitle}
              placeholder="Review headline..."
              placeholderTextColor={MOBILE_THEME.colors.textMuted}
              style={styles.formInput}
            />
            <TextInput
              value={revComment}
              onChangeText={setRevComment}
              placeholder="Share your experience (min 10 chars)..."
              placeholderTextColor={MOBILE_THEME.colors.textMuted}
              multiline
              style={styles.formInput}
            />
            <TouchableOpacity
              style={styles.commSubmitBtn}
              onPress={async () => {
                setCommMsg(null);
                setCommErr(null);
                try {
                  const res = await client.createCollegeReview(detail.id, {
                    academicsRating: revRating,
                    infrastructureRating: revRating,
                    placementsRating: revRating,
                    valueRating: revRating,
                    campusLifeRating: revRating,
                    title: revTitle,
                    comment: revComment,
                  });
                  setRevTitle('');
                  setRevComment('');
                  if (res?.summary) setReviewSummary(res.summary);
                  const fresh = await client.getCollegeReviews(detail.id).catch(() => null);
                  if (fresh?.reviews) setReviews(fresh.reviews);
                  setCommMsg('Review published!');
                } catch (err: any) {
                  setCommErr(err?.message || 'Sign in as a Student on Profile to post a review.');
                }
              }}
            >
              <Text style={styles.commSubmitText}>Post Review</Text>
            </TouchableOpacity>
          </View>
        )}

        {communityTab === 'qa' && (
          <View style={styles.commSection}>
            {questions.length === 0 ? (
              <Text style={styles.bodyText}>No questions posted yet. Ask admissions below!</Text>
            ) : (
              questions.slice(0, 6).map((qItem) => (
                <View key={qItem.id} style={styles.commItem}>
                  <Text style={styles.commItemTitle}>{qItem.question}</Text>
                  <Text style={styles.pagerMeta}>Asked by {qItem.authorName || 'Student'}</Text>
                  {qItem.answer ? (
                    <Text style={styles.officialReply}>Official Reply: {qItem.answer}</Text>
                  ) : null}
                </View>
              ))
            )}

            <TextInput
              value={questionDraft}
              onChangeText={setQuestionDraft}
              placeholder="Ask about entrance, scholarships, or seats (min 8 chars)..."
              placeholderTextColor={MOBILE_THEME.colors.textMuted}
              style={styles.formInput}
            />
            <TouchableOpacity
              style={styles.commSubmitBtn}
              onPress={async () => {
                setCommMsg(null);
                setCommErr(null);
                try {
                  await client.askCollegeQuestion(detail.id, { question: questionDraft });
                  setQuestionDraft('');
                  const fresh = await client.getCollegeQuestions(detail.id).catch(() => null);
                  if (Array.isArray(fresh)) setQuestions(fresh);
                  setCommMsg('Question posted!');
                } catch (err: any) {
                  setCommErr(err?.message || 'Sign in as a Student on Profile to ask a question.');
                }
              }}
            >
              <Text style={styles.commSubmitText}>Ask Question</Text>
            </TouchableOpacity>
          </View>
        )}

        {communityTab === 'chat' && (
          <View style={styles.commSection}>
            {!client.currentUser ? (
              <Text style={styles.bodyText}>
                Sign in with your Student account on the Profile tab to chat 1-to-1 with admissions counselors.
              </Text>
            ) : (
              <>
                {chatMessages.length === 0 ? (
                  <Text style={styles.bodyText}>
                    Start a private conversation with {detail.name} admissions.
                  </Text>
                ) : (
                  chatMessages.map((msg: any) => (
                    <View key={msg.id} style={styles.commItem}>
                      <Text style={styles.commItemTitle}>{msg.senderName || 'Participant'}</Text>
                      <Text style={styles.bodyText}>{msg.body}</Text>
                    </View>
                  ))
                )}
                <View style={styles.chatComposerRow}>
                  <TextInput
                    value={chatDraft}
                    onChangeText={setChatDraft}
                    placeholder="Message admissions counselor..."
                    placeholderTextColor={MOBILE_THEME.colors.textMuted}
                    style={[styles.formInput, { flex: 1 }]}
                  />
                  <TouchableOpacity
                    style={styles.chatSendBtn}
                    onPress={async () => {
                      setCommMsg(null);
                      setCommErr(null);
                      try {
                        await client.sendInquiryMessage(detail.id, { body: chatDraft });
                        setChatDraft('');
                        const refreshed = await client
                          .getCollegeInquiryThreads(detail.id)
                          .catch(() => null);
                        if (refreshed?.threads?.[0]?.messages) {
                          setChatMessages(refreshed.threads[0].messages);
                        }
                        setCommMsg('Message sent to admissions!');
                      } catch (err: any) {
                        setCommErr(err?.message || 'Message must be at least 2 characters.');
                      }
                    }}
                  >
                    <Ionicons name="send" size={16} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  content: { padding: 16, paddingBottom: 32, gap: 12 },
  topActionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  backText: { color: MOBILE_THEME.colors.primary, fontWeight: '700', fontSize: 13 },
  shareChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  shareChipText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.primary },
  errorText: { color: MOBILE_THEME.colors.danger, fontSize: 13 },
  offlineBanner: {
    backgroundColor: '#FEF3C7',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  offlineText: { color: '#92400E', fontSize: 12, fontWeight: '600' },
  heroCard: {
    height: 190,
    borderRadius: 18,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  heroImage: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  heroOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.54)',
  },
  heroBody: { padding: 16, gap: 4 },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  ratingText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  heroTitle: { color: '#FFFFFF', fontSize: 19, fontWeight: '800' },
  heroMeta: { color: '#DBEAFE', fontSize: 12 },
  uniLinkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: MOBILE_THEME.colors.accentBg,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    borderRadius: 14,
    padding: 12,
  },
  uniLinkLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  uniIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uniLabel: { fontSize: 11, fontWeight: '600', color: MOBILE_THEME.colors.textMuted },
  uniName: { fontSize: 13, fontWeight: '800', color: MOBILE_THEME.colors.primary },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    padding: 14,
    gap: 10,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: MOBILE_THEME.colors.text },
  bodyText: { fontSize: 12, color: MOBILE_THEME.colors.textMuted, lineHeight: 18 },
  infoList: { gap: 6 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoText: { fontSize: 12, color: MOBILE_THEME.colors.text, flex: 1 },
  infoLink: { fontSize: 12, color: MOBILE_THEME.colors.primary, fontWeight: '600', flex: 1 },
  chipBlock: { gap: 8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badgeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeChipText: { fontSize: 11, fontWeight: '700', color: '#166534' },
  chip: {
    backgroundColor: MOBILE_THEME.colors.accentBg,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipText: { fontSize: 11, fontWeight: '600', color: MOBILE_THEME.colors.primary },
  feeHighlight: { fontSize: 13, fontWeight: '800', color: MOBILE_THEME.colors.primary },
  galleryStrip: { flexGrow: 0, marginTop: 8 },
  galleryImg: {
    width: 210,
    height: 130,
    borderRadius: 14,
    marginRight: 10,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: MOBILE_THEME.colors.canvas,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.hairline,
    paddingHorizontal: 10,
  },
  searchInput: { flex: 1, paddingVertical: 8, fontSize: 12, color: MOBILE_THEME.colors.text },
  offeringList: { gap: 8 },
  offeringRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.hairline,
    borderRadius: 12,
    padding: 12,
  },
  offeringTitle: { fontSize: 13, fontWeight: '700', color: MOBILE_THEME.colors.text },
  offeringMeta: { fontSize: 11, color: MOBILE_THEME.colors.textMuted, marginTop: 2 },
  pagerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
  },
  pageBtn: {
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#FFFFFF',
  },
  disabledBtn: { opacity: 0.4 },
  pageBtnText: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.text },
  pagerMeta: { fontSize: 11, color: MOBILE_THEME.colors.textMuted, fontWeight: '600' },
  commTabs: { flexDirection: 'row', gap: 6 },
  commTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: MOBILE_THEME.colors.canvas,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.hairline,
  },
  commTabActive: {
    backgroundColor: MOBILE_THEME.colors.primary,
    borderColor: MOBILE_THEME.colors.primary,
  },
  commTabText: { fontSize: 11, fontWeight: '700', color: MOBILE_THEME.colors.textMuted },
  commTabTextActive: { color: '#FFFFFF' },
  commSection: { gap: 8 },
  commItem: {
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.hairline,
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  commItemHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  commItemTitle: { fontSize: 13, fontWeight: '700', color: MOBILE_THEME.colors.text, flex: 1 },
  commScore: { fontSize: 12, fontWeight: '800', color: '#D97706' },
  officialReply: {
    marginTop: 4,
    backgroundColor: MOBILE_THEME.colors.accentBg,
    borderRadius: 8,
    padding: 8,
    fontSize: 12,
    color: MOBILE_THEME.colors.primary,
    fontWeight: '600',
  },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: MOBILE_THEME.colors.text, marginTop: 4 },
  chipActive: { backgroundColor: MOBILE_THEME.colors.primary, borderColor: MOBILE_THEME.colors.primary },
  chipTextActive: { color: '#FFFFFF' },
  formInput: {
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.accentBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12,
    color: MOBILE_THEME.colors.text,
  },
  commSubmitBtn: {
    backgroundColor: MOBILE_THEME.colors.primary,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  commSubmitText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  commOkText: { color: MOBILE_THEME.colors.success, fontSize: 12, fontWeight: '700' },
  chatComposerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chatSendBtn: {
    backgroundColor: MOBILE_THEME.colors.primary,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
