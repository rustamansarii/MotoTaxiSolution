import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Image,
} from 'react-native';
import { COLORS } from '../../theme/colors';
import { RADIUS, SPACING } from '../../theme/spacing';
import { TYPOGRAPHY } from '../../theme/typography';
import { responsiveFont } from '../../utils/responsive';
import Icon from '../Icon';
import { formatCurrency } from '../../utils/formatters';
import { CURRENCY_SYMBOL, APP_CURRENCY } from '../../config/currencyConfig';

export const QRCodePayment = ({
  amount = 24.5,
  currency = APP_CURRENCY,
  qrStatus = 'pending', // 'pending' | 'verifying' | 'success' | 'failed'
  paymentStatus = 'PENDING',
  paymentQr = null,
  qrPayload = '',
  onChangeQrPayload,
  isDriver = false,
  onScanDemo,
  onCheckStatus,
  onRequestQRCode,
  onSimulateSuccess,
  checking = false,
  disabled = false,
  error = null,
}) => {
  const [countdown, setCountdown] = useState(299); // 5 min countdown

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const minutes = Math.floor(countdown / 60);
  const seconds = countdown % 60;
  const timeFormatted = `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;

  const formattedAmount = formatCurrency(
    amount,
    currency === 'USD' ? CURRENCY_SYMBOL : (currency === 'INR' ? '₹' : (currency || CURRENCY_SYMBOL))
  );

  // Extract socket API QR image only - no local mock QR matrix
  let imageUri = null;

  if (paymentQr) {
    if (typeof paymentQr === 'string') {
      const trimmed = paymentQr.trim();
      if (
        trimmed.startsWith('data:image/') ||
        trimmed.startsWith('http://') ||
        trimmed.startsWith('https://')
      ) {
        imageUri = trimmed;
      } else if (
        trimmed.startsWith('iVBORw0KGgo') ||
        trimmed.startsWith('/9j/') ||
        trimmed.includes(';base64,')
      ) {
        imageUri = trimmed.startsWith('data:')
          ? trimmed
          : `data:image/png;base64,${trimmed}`;
      }
    } else if (typeof paymentQr === 'object') {
      const rawBase64 =
        paymentQr.qr_image_base64 ||
        paymentQr.qr_image ||
        paymentQr.image_base64 ||
        paymentQr.image;
      if (rawBase64 && typeof rawBase64 === 'string') {
        imageUri = rawBase64.startsWith('data:')
          ? rawBase64
          : `data:image/png;base64,${rawBase64}`;
      } else if (typeof paymentQr.qr_url === 'string') {
        imageUri = paymentQr.qr_url;
      } else if (typeof paymentQr.url === 'string') {
        imageUri = paymentQr.url;
      }
    }
  }

  // Fallback to qrPayload only if it is actually an image URL or base64 image from socket
  if (!imageUri && typeof qrPayload === 'string' && qrPayload.trim()) {
    const trimmed = qrPayload.trim();
    if (
      trimmed.startsWith('data:image/') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://')
    ) {
      imageUri = trimmed;
    } else if (
      trimmed.startsWith('iVBORw0KGgo') ||
      trimmed.startsWith('/9j/') ||
      trimmed.includes(';base64,')
    ) {
      imageUri = trimmed.startsWith('data:')
        ? trimmed
        : `data:image/png;base64,${trimmed}`;
    }
  }

  return (
    <View style={styles.container}>
      {/* QR Code Presentation Box */}
      <View style={styles.qrCard}>
        {/* Header Tag */}
        <View style={styles.cardHeader}>
          <View style={styles.liveTag}>
            <View style={styles.livePulseDot} />
            <Text style={styles.liveTagText}>
              {isDriver ? 'DRIVER QR CODE' : 'SCAN TO PAY'}
            </Text>
          </View>
          <Text style={styles.countdownText}>Expires in {timeFormatted}</Text>
        </View>

        {/* QR Code Box */}
        <View style={styles.qrFrameContainer}>
          <View style={[styles.cornerMarker, styles.cornerTL]} />
          <View style={[styles.cornerMarker, styles.cornerTR]} />
          <View style={[styles.cornerMarker, styles.cornerBL]} />
          <View style={[styles.cornerMarker, styles.cornerBR]} />

          {imageUri ? (
            <Image
              source={{ uri: imageUri }}
              style={styles.qrImage}
              resizeMode="contain"
            />
          ) : (
            <View style={styles.qrLoadingBox}>
              <ActivityIndicator size="large" color={COLORS.primary} />
              <Text style={styles.qrLoadingText}>Generating QR Code...</Text>
              {onRequestQRCode && (
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={onRequestQRCode}
                  style={styles.getQrBtn}
                >
                  <Icon name="refresh" size={14} color={COLORS.white} />
                  <Text style={styles.getQrBtnText}>Get QR Code</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>

        {/* Amount Section */}
        <View style={styles.amountSection}>
          <Text style={styles.amountLabel}>PAYMENT AMOUNT</Text>
          <Text style={styles.amountValue}>{formattedAmount}</Text>
          <View
            style={[
              styles.statusPill,
              qrStatus === 'success'
                ? styles.statusPillSuccess
                : styles.statusPillPending,
            ]}
          >
            <Icon
              name={qrStatus === 'success' ? 'checkmark-circle' : 'time'}
              size={12}
              color={qrStatus === 'success' ? '#047857' : '#B45309'}
            />
            <Text
              style={[
                styles.statusPillText,
                qrStatus === 'success'
                  ? styles.statusPillTextSuccess
                  : styles.statusPillTextPending,
              ]}
            >
              {qrStatus === 'success' ? 'STATUS: PAID' : 'STATUS: PENDING'}
            </Text>
          </View>
        </View>

        {/* Instructions */}
        <Text style={styles.instructions}>
          {isDriver
            ? 'Show this QR code on your phone. Passenger will scan with their app or UPI wallet.'
            : 'Scan this QR code using your Mobile Money or UPI / banking app to complete payment.'}
        </Text>

        {/* Status indicator bar */}
        <View
          style={[
            styles.statusBanner,
            qrStatus === 'success'
              ? styles.statusBannerSuccess
              : qrStatus === 'failed'
              ? styles.statusBannerFailed
              : styles.statusBannerPending,
          ]}
        >
          <Icon
            name={
              qrStatus === 'success'
                ? 'check-circle'
                : qrStatus === 'failed'
                ? 'alert-circle'
                : 'time'
            }
            size={16}
            color={
              qrStatus === 'success'
                ? '#047857'
                : qrStatus === 'failed'
                ? '#B91C1C'
                : '#B45309'
            }
          />
          <Text
            style={[
              styles.statusBannerText,
              qrStatus === 'success'
                ? styles.statusBannerTextSuccess
                : qrStatus === 'failed'
                ? styles.statusBannerTextFailed
                : styles.statusBannerTextPending,
            ]}
          >
            {qrStatus === 'success'
              ? 'Payment Received Successfully!'
              : qrStatus === 'failed'
              ? 'Payment Failed or Expired'
              : isDriver
              ? 'Payment Status: PENDING (Awaiting Rider Payment)'
              : 'Payment Status: PENDING (Scan QR Code to Pay)'}
          </Text>
        </View>

        {/* Check Status Button (for both Rider and Driver) */}
        {onCheckStatus && (
          <TouchableOpacity
            activeOpacity={0.8}
            disabled={checking || disabled}
            onPress={onCheckStatus}
            style={[styles.checkBtn, checking && styles.checkBtnDisabled]}
          >
            {checking ? (
              <ActivityIndicator size="small" color={COLORS.primaryDark} />
            ) : (
              <>
                <Icon name="refresh" size={16} color={COLORS.primaryDark} />
                <Text style={styles.checkBtnText}>Check Payment Status</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: SPACING.md,
  },
  qrCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.large,
    padding: SPACING.lg,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.border,
    shadowColor: COLORS.text,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  cardHeader: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  liveTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.secondPrimaryLight,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: RADIUS.round,
  },
  livePulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.secondPrimary,
    marginRight: 6,
  },
  liveTagText: {
    fontSize: responsiveFont(10),
    fontWeight: '800',
    color: COLORS.secondPrimary,
    letterSpacing: 0.5,
  },
  countdownText: {
    ...TYPOGRAPHY.caption,
    fontWeight: '600',
    color: COLORS.textLight,
    fontSize: responsiveFont(11),
  },
  qrFrameContainer: {
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.medium,
    position: 'relative',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    marginBottom: SPACING.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrImage: {
    width: 240,
    height: 240,
    borderRadius: RADIUS.small,
    backgroundColor: '#FFFFFF',
  },
  cornerMarker: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderColor: COLORS.primary,
  },
  cornerTL: {
    top: 4,
    left: 4,
    borderTopWidth: 3,
    borderLeftWidth: 3,
  },
  cornerTR: {
    top: 4,
    right: 4,
    borderTopWidth: 3,
    borderRightWidth: 3,
  },
  cornerBL: {
    bottom: 4,
    left: 4,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
  },
  cornerBR: {
    bottom: 4,
    right: 4,
    borderBottomWidth: 3,
    borderRightWidth: 3,
  },
  amountSection: {
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  amountLabel: {
    ...TYPOGRAPHY.caption,
    fontSize: responsiveFont(10),
    fontWeight: '700',
    color: COLORS.textLight,
    letterSpacing: 0.5,
  },
  amountValue: {
    ...TYPOGRAPHY.h1,
    fontSize: responsiveFont(28),
    fontWeight: '900',
    color: COLORS.text,
    marginTop: 2,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.round,
    marginTop: 6,
    gap: 4,
  },
  statusPillPending: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  statusPillSuccess: {
    backgroundColor: '#D1FAE5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  statusPillText: {
    fontSize: responsiveFont(11),
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  statusPillTextPending: {
    color: '#B45309',
  },
  statusPillTextSuccess: {
    color: '#065F46',
  },
  instructions: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textLight,
    textAlign: 'center',
    paddingHorizontal: SPACING.md,
    lineHeight: 16,
    marginBottom: SPACING.md,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.medium,
    gap: SPACING.xs,
    marginBottom: SPACING.md,
  },
  statusBannerPending: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  statusBannerSuccess: {
    backgroundColor: '#D1FAE5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  statusBannerFailed: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  statusBannerText: {
    ...TYPOGRAPHY.caption,
    fontWeight: '700',
    flex: 1,
  },
  statusBannerTextPending: {
    color: '#B45309',
  },
  statusBannerTextSuccess: {
    color: '#047857',
  },
  statusBannerTextFailed: {
    color: '#B91C1C',
  },
  checkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: 48,
    borderRadius: RADIUS.medium,
    backgroundColor: COLORS.inputBg,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    gap: 8,
  },
  checkBtnDisabled: {
    opacity: 0.6,
  },
  checkBtnText: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  qrLoadingBox: {
    width: 240,
    height: 240,
    backgroundColor: '#F8FAFC',
    borderRadius: RADIUS.medium,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
  },
  qrLoadingText: {
    ...TYPOGRAPHY.caption,
    fontWeight: '700',
    color: COLORS.textLight,
    marginTop: 10,
    marginBottom: 12,
    textAlign: 'center',
  },
  getQrBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.round,
    gap: 6,
  },
  getQrBtnText: {
    fontSize: responsiveFont(11),
    fontWeight: '800',
    color: COLORS.white,
  },
});

export default QRCodePayment;
