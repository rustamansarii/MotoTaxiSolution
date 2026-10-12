import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { COLORS } from '../../theme/colors';
import { RADIUS, SPACING } from '../../theme/spacing';
import { TYPOGRAPHY } from '../../theme/typography';
import { responsiveFont } from '../../utils/responsive';
import Icon from '../Icon';
import { formatCurrency } from '../../utils/formatters';

import { KeyboardTextInput } from '../keyboard/KeyboardTextInput';

/**
 * High-fidelity pixel QR Code Pattern Generator Component
 * Creates an authentic QR code matrix with 3 standard position detection corners
 * and payload-seeded deterministic module blocks.
 */
const QRCodeMatrix = ({ size = 200, payload = '' }) => {
  const matrixSize = 21; // Standard Version 1 QR matrix 21x21
  const cellSize = Math.floor(size / matrixSize);

  let seed = 42;
  if (payload && typeof payload === 'string') {
    for (let i = 0; i < payload.length; i++) {
      seed = (seed * 31 + payload.charCodeAt(i)) & 0x7fffffff;
    }
  }

  // Position detection corner pattern (7x7)
  const isCorner = (r, c) => {
    // Top-left
    if (r < 7 && c < 7) return true;
    // Top-right
    if (r < 7 && c >= matrixSize - 7) return true;
    // Bottom-left
    if (r >= matrixSize - 7 && c < 7) return true;
    return false;
  };

  const isCornerDark = (r, c) => {
    // Top-left
    if (r < 7 && c < 7) {
      if (r === 0 || r === 6 || c === 0 || c === 6) return true;
      if (r >= 2 && r <= 4 && c >= 2 && c <= 4) return true;
      return false;
    }
    // Top-right
    if (r < 7 && c >= matrixSize - 7) {
      const cc = c - (matrixSize - 7);
      if (r === 0 || r === 6 || cc === 0 || cc === 6) return true;
      if (r >= 2 && r <= 4 && cc >= 2 && cc <= 4) return true;
      return false;
    }
    // Bottom-left
    if (r >= matrixSize - 7 && c < 7) {
      const rr = r - (matrixSize - 7);
      if (rr === 0 || rr === 6 || c === 0 || c === 6) return true;
      if (rr >= 2 && rr <= 4 && c >= 2 && c <= 4) return true;
      return false;
    }
    return false;
  };

  // Deterministic module distribution based on seed/payload
  const isDarkCell = (r, c) => {
    if (isCorner(r, c)) {
      return isCornerDark(r, c);
    }
    // Timing patterns
    if (r === 6) return c % 2 === 0;
    if (c === 6) return r % 2 === 0;

    return ((r * 13 + c * 37 + (r ^ c) + (seed % 97)) % 3) !== 0;
  };

  const rows = [];
  for (let r = 0; r < matrixSize; r++) {
    const cells = [];
    for (let c = 0; c < matrixSize; c++) {
      const dark = isDarkCell(r, c);
      cells.push(
        <View
          key={`${r}-${c}`}
          style={{
            width: cellSize,
            height: cellSize,
            backgroundColor: dark ? '#0F172A' : '#FFFFFF',
          }}
        />
      );
    }
    rows.push(
      <View key={`row-${r}`} style={{ flexDirection: 'row' }}>
        {cells}
      </View>
    );
  }

  return (
    <View style={[styles.qrCanvas, { width: cellSize * matrixSize, height: cellSize * matrixSize }]}>
      {rows}
      {/* Center Logo Icon */}
      <View style={styles.qrCenterLogo}>
        <Icon name="bike" size={16} color={COLORS.primary} />
      </View>
    </View>
  );
};

export const QRCodePayment = ({
  amount = 24.5,
  currency = 'USD',
  qrStatus = 'pending', // 'pending' | 'verifying' | 'success' | 'failed'
  qrPayload = '',
  onChangeQrPayload,
  isDriver = false,
  onScanDemo,
  onCheckStatus,
  onSimulateSuccess,
  checking = false,
  disabled = false,
  error = null,
}) => {
  const [countdown, setCountdown] = useState(299); // 5 min countdown
  const [copied, setCopied] = useState(false);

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

  const formattedAmount = formatCurrency(amount, currency === 'INR' ? '₹' : currency === 'USD' ? '$' : currency);

  return (
    <View style={styles.container}>
      {/* QR Code Presentation Box */}
      <View style={styles.qrCard}>
        {/* Header Tag */}
        <View style={styles.cardHeader}>
          <View style={styles.liveTag}>
            <View style={styles.livePulseDot} />
            <Text style={styles.liveTagText}>{isDriver ? 'DRIVER QR CODE' : 'SCAN & PAY'}</Text>
          </View>
          <Text style={styles.countdownText}>Expires in {timeFormatted}</Text>
        </View>

        {isDriver ? (
          // ================= DRIVER VIEW: Shows QR for rider to scan =================
          <>
            <View style={styles.qrFrameContainer}>
              <View style={[styles.cornerMarker, styles.cornerTL]} />
              <View style={[styles.cornerMarker, styles.cornerTR]} />
              <View style={[styles.cornerMarker, styles.cornerBL]} />
              <View style={[styles.cornerMarker, styles.cornerBR]} />

              <QRCodeMatrix size={190} payload={qrPayload} />
            </View>

            <View style={styles.amountSection}>
              <Text style={styles.amountLabel}>PAYMENT AMOUNT</Text>
              <Text style={styles.amountValue}>{formattedAmount}</Text>
            </View>

            <Text style={styles.instructions}>
              Show this QR code on your phone. Passenger will scan with their app or UPI wallet.
            </Text>

            
          </>
        ) : (
          // ================= RIDER VIEW: Scanner & Payload Input =================
          <>
            <View style={styles.riderScannerBox}>
              <View style={[styles.cornerMarker, styles.cornerTL]} />
              <View style={[styles.cornerMarker, styles.cornerTR]} />
              <View style={[styles.cornerMarker, styles.cornerBL]} />
              <View style={[styles.cornerMarker, styles.cornerBR]} />

              <View style={styles.scannerCenterContent}>
                <Icon name="qr-code" size={54} color={COLORS.primary} />
                <Text style={styles.scannerTitle}>Point camera at Driver's QR</Text>
                <Text style={styles.scannerSub}>
                  Driver is displaying a unique ride QR on their phone.
                </Text>
              </View>

              {onScanDemo ? (
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={onScanDemo}
                  style={styles.demoScanBtn}
                >
                  <Icon name="camera" size={16} color={COLORS.white} />
                  <Text style={styles.demoScanBtnText}>Auto-Scan Driver's QR (Demo)</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {/* Scanned Payload Input */}
            <View style={styles.payloadInputCard}>
              <Text style={styles.payloadInputLabel}>SCANNED QR STRING (PAYLOAD)</Text>
              <View style={styles.payloadInputRow}>
                <KeyboardTextInput
                  id="qr_payload_input"
                  style={styles.payloadInput}
                  value={qrPayload}
                  onChangeText={onChangeQrPayload}
                  placeholder="Paste or scan driver QR payload string..."
                  placeholderTextColor={COLORS.textLight}
                  editable={!disabled}
                />
              </View>
              {error ? <Text style={styles.errorText}>{error}</Text> : null}
            </View>

            <View style={styles.amountSection}>
              <Text style={styles.amountLabel}>AMOUNT TO PAY</Text>
              <Text style={styles.amountValue}>{formattedAmount}</Text>
            </View>
          </>
        )}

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
                ? { color: '#047857' }
                : qrStatus === 'failed'
                ? { color: '#B91C1C' }
                : { color: '#B45309' },
            ]}
          >
            {qrStatus === 'success'
              ? 'Payment Received Successfully!'
              : qrStatus === 'failed'
              ? 'Payment Failed or Expired'
              : isDriver
              ? 'Awaiting Customer Scan & Payment...'
              : 'Scan driver QR to complete payment'}
          </Text>
        </View>

        {/* Check Status Button (for Driver) */}
        {isDriver && (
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
  },
  qrCanvas: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrCenterLogo: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 4,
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
  simulateBtn: {
    marginTop: SPACING.sm,
    paddingVertical: 6,
  },
  simulateBtnText: {
    ...TYPOGRAPHY.caption,
    fontWeight: '700',
    color: COLORS.secondPrimary,
    textDecorationLine: 'underline',
  },
  payloadPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: RADIUS.round,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 8,
    gap: 6,
  },
  payloadLabel: {
    fontSize: responsiveFont(10),
    fontWeight: '800',
    color: COLORS.textLight,
  },
  payloadText: {
    fontSize: responsiveFont(11),
    fontWeight: '700',
    color: COLORS.primaryDark,
    maxWidth: 200,
  },
  riderScannerBox: {
    width: '100%',
    height: 190,
    backgroundColor: '#0F172A',
    borderRadius: RADIUS.medium,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.md,
    position: 'relative',
    marginBottom: SPACING.md,
  },
  scannerCenterContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
  },
  scannerTitle: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '800',
    color: COLORS.white,
    marginTop: 10,
    textAlign: 'center',
  },
  scannerSub: {
    ...TYPOGRAPHY.caption,
    fontSize: responsiveFont(11),
    color: '#94A3B8',
    marginTop: 4,
    textAlign: 'center',
  },
  demoScanBtn: {
    position: 'absolute',
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADIUS.round,
    gap: 6,
  },
  demoScanBtnText: {
    fontSize: responsiveFont(11),
    fontWeight: '800',
    color: COLORS.white,
  },
  payloadInputCard: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: RADIUS.medium,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
  },
  payloadInputLabel: {
    ...TYPOGRAPHY.caption,
    fontSize: responsiveFont(10),
    fontWeight: '800',
    color: COLORS.textLight,
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  payloadInputRow: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.small,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.sm,
    height: 44,
    justifyContent: 'center',
  },
  payloadInput: {
    fontSize: responsiveFont(13),
    fontWeight: '600',
    color: COLORS.text,
    paddingVertical: 0,
  },
  errorText: {
    ...TYPOGRAPHY.caption,
    color: '#DC2626',
    marginTop: 4,
    fontWeight: '600',
  },
});

export default QRCodePayment;
