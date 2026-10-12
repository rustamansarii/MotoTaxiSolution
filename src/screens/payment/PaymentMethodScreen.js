import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ScrollView,
  Platform,
  Alert,
  TouchableOpacity,
  Keyboard,
} from 'react-native';
import { useKeyboardSafe } from '../../components/keyboard/KeyboardContext';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { COLORS } from '../../theme/colors';
import { RADIUS, SPACING } from '../../theme/spacing';
import { TYPOGRAPHY } from '../../theme/typography';
import Header from '../../components/Header';
import Icon from '../../components/Icon';
import { useResponsive, responsiveFont } from '../../utils/responsive';
import { formatCurrency } from '../../utils/formatters';
import {
  PaymentMethodSelector,
  CardPaymentForm,
  QRCodePayment,
  MobileMoneyForm,
  CashPayment,
  PaymentButton,
  PaymentStatus,
} from '../../components/payment';
import {
  riderGetPaymentInfo,
  riderPay,
  clearPaymentState,
} from '../../redux/features/rider/riderSlice';
import {
  driverGetPaymentInfo,
  driverCompleteTrip,
  clearPaymentReceivedNotice,
} from '../../redux/features/driver/driverSlice';

export const PaymentMethodScreen = ({ navigation, route }) => {
  const dispatch = useDispatch();
  const { insets } = useResponsive();
  const keyboard = useKeyboardSafe ? useKeyboardSafe() : null;

  const isDriver = route.params?.isDriver ?? false;

  // Redux States
  const riderState = useSelector((state) => state.rider);
  const driverState = useSelector((state) => state.driver);
  const authUser = useSelector((state) => state.auth?.user);

  const riderPaymentInfo = riderState?.paymentInfo;
  const riderPaymentStatus = riderState?.paymentStatus; // 'idle' | 'loading' | 'success' | 'failed'
  const riderPaymentPaid = riderState?.paymentPaid;
  const riderPaymentError = riderState?.paymentError;
  const riderTripStatus = riderState?.tripStatus;
  const riderCompletedTrip = riderState?.completedTrip;

  const driverPaymentInfo = driverState?.paymentInfo;
  const driverCanComplete = driverState?.canCompleteTrip;
  const driverPaymentReceived = driverState?.paymentReceivedNotice;
  const driverRideStatus = driverState?.rideStatus;

  // Resolved trip parameters
  const rideId =
    route.params?.ride_id ||
    route.params?.rideId ||
    route.params?.tripId ||
    (isDriver ? driverState?.activeRide?.ride_id : riderState?.activeRideId) ||
    69;

  const paymentInfo = isDriver ? driverPaymentInfo : riderPaymentInfo;

  const totalFare =
    paymentInfo?.amount ??
    route.params?.fare ??
    route.params?.totalFare ??
    route.params?.amount ??
    468.26;

  const currency = paymentInfo?.currency || route.params?.currency || 'INR';
  const pickup = route.params?.pickup || 'Pickup Location';
  const destination = route.params?.destination || 'Destination';
  const passengerName =
    route.params?.passengerName ||
    route.params?.riderName ||
    riderPaymentInfo?.rider_phone ||
    'Passenger';
  const distance = route.params?.distance || '5.2 km';
  const duration = route.params?.duration || '14 mins';
  const vehicleType = route.params?.vehicleType || 'CAR';

  // Driver details
  const driverPhone =
    paymentInfo?.driver_phone ||
    route.params?.driverPhone ||
    route.params?.driver_phone ||
    authUser?.phone_number ||
    authUser?.phone ||
    '+2379876543214';

  const driverName =
    paymentInfo?.driver_name ||
    route.params?.driverName ||
    route.params?.driver_name ||
    authUser?.full_name ||
    (authUser?.first_name ? `${authUser.first_name} ${authUser.last_name || ''}`.trim() : null) ||
    'Driver Partner';

  // Payment method selection:
  // For Driver: "qr" | "mobile_money" | "cash" (No card)
  // For Rider: "card" | "qr" | "mobile_money" (No cash)
  const [paymentMethod, setPaymentMethod] = useState(() => {
    if (isDriver) {
      if (paymentInfo?.payment_method === 'MOBILE_MONEY') return 'mobile_money';
      if (paymentInfo?.payment_method === 'UPI') return 'qr';
      return 'cash';
    }
    return 'card';
  });

  useEffect(() => {
    if (isDriver && paymentMethod === 'card') {
      setPaymentMethod('cash');
    }
    if (!isDriver && (paymentMethod === 'cash' || paymentMethod === 'qr')) {
      setPaymentMethod('card');
    }
  }, [isDriver, paymentMethod]);

  // Form states with realistic demo card data
  const [cardData, setCardData] = useState({
    cardNumber: '4242 4242 4242 4242',
    cardHolder: 'JOHN DOE',
    expiry: '12/28',
    cvv: '123',
  });

  const [qrPayload, setQrPayload] = useState('');
  const [mobileData, setMobileData] = useState({
    riderNumber: authUser?.phone || authUser?.phone_number || '',
    amount: String(totalFare),
  });

  const [cashNote, setCashNote] = useState('');
  const [formErrors, setFormErrors] = useState({});

  const scrollViewRef = useRef(null);

  // Auto-scroll input into clean, user-friendly view above custom keyboard
  const scrollToInput = useCallback((inputId) => {
    const isMomo = inputId === 'momo_rider_number';
    const isCard = inputId?.startsWith('payment_card_');

    if (isMomo) {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 40);
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 150);
    } else if (isCard) {
      if (
        inputId === 'payment_card_cvv' ||
        inputId === 'payment_card_expiry'
      ) {
        setTimeout(() => {
          scrollViewRef.current?.scrollToEnd({ animated: true });
        }, 40);
      } else {
        setTimeout(() => {
          scrollViewRef.current?.scrollTo({ y: 160, animated: true });
        }, 40);
      }
    }
  }, []);

  useEffect(() => {
    if (keyboard?.keyboardVisible && keyboard?.activeInputId) {
      scrollToInput(keyboard.activeInputId);
    }
  }, [keyboard?.keyboardVisible, keyboard?.activeInputId, scrollToInput]);

  // 1. Fetch payment info over WebSocket on mount
  useEffect(() => {
    if (rideId) {
      if (isDriver) {
        dispatch(driverGetPaymentInfo({ rideId }));
      } else {
        dispatch(riderGetPaymentInfo({ rideId }));
      }
    }

    return () => {
      if (!isDriver && !riderPaymentPaid && riderPaymentStatus !== 'success') {
        dispatch(clearPaymentState());
      }
    };
  }, [rideId, isDriver, riderPaymentPaid, riderPaymentStatus, dispatch]);

  // 2. Pre-fill demo card when received from backend
  useEffect(() => {
    if (riderPaymentInfo?.demo_card) {
      const dc = riderPaymentInfo.demo_card;
      setCardData({
        cardNumber: dc.number || '4242 4242 4242 4242',
        cardHolder: dc.name || 'JOHN DOE',
        expiry: dc.expiry || '12/28',
        cvv: dc.cvv || '123',
      });
    }
  }, [riderPaymentInfo]);

  // 3. Keep mobile amount synchronized with fare
  useEffect(() => {
    if (totalFare) {
      setMobileData((prev) => ({
        ...prev,
        amount: String(totalFare),
      }));
    }
  }, [totalFare]);

  // 4. Automatically navigate to rating when ride completes
  useEffect(() => {
    if (!isDriver && (riderTripStatus === 'completed' || riderCompletedTrip)) {
      navigation.replace('Rating', {
        ride_id: rideId,
        totalFare: riderCompletedTrip?.final_fare || totalFare,
        currency,
      });
    }
  }, [riderTripStatus, riderCompletedTrip, rideId, totalFare, currency, isDriver, navigation]);

  // 5. If driver completes trip, navigate to DriverTripCompleted
  useEffect(() => {
    if (isDriver && driverRideStatus === 'completed') {
      navigation.replace('DriverTripCompleted', {
        ride_id: rideId,
        pickup,
        destination,
        passengerName,
        fare: totalFare,
        currency,
        distance,
        duration,
        vehicleType,
      });
    }
  }, [driverRideStatus, isDriver, rideId, pickup, destination, passengerName, totalFare, currency, distance, duration, vehicleType, navigation]);

  const formattedAmount = formatCurrency(
    totalFare,
    currency === 'INR' ? '₹' : currency === 'USD' ? '$' : currency
  );

  const handleSelectMethod = (methodId) => {
    if (riderPaymentStatus === 'loading') return;
    setPaymentMethod(methodId);
    setFormErrors({});
  };

  // ---------------- Submissions via WebSocket ----------------
  const handleSubmitCard = () => {
    if (isDriver) return;

    if (!cardData.cardNumber.trim()) {
      setFormErrors({ cardNumber: 'Card number is required' });
      return;
    }
    if (!cardData.cvv.trim()) {
      setFormErrors({ cvv: 'CVV is required' });
      return;
    }

    dispatch(
      riderPay({
        ride_id: Number(rideId),
        method: 'CARD',
        card_number: cardData.cardNumber,
        card_name: cardData.cardHolder,
        expiry: cardData.expiry,
        cvv: cardData.cvv,
      })
    );
  };

  const handleSubmitQR = () => {
    if (isDriver) {
      dispatch(driverCompleteTrip({ rideId }));
      return;
    }

    if (!qrPayload.trim()) {
      Alert.alert(
        'QR Code String Required',
        'Please scan the driver\'s QR code or click "Auto-Scan Driver\'s QR (Demo)" to populate the payload.'
      );
      return;
    }

    dispatch(
      riderPay({
        ride_id: Number(rideId),
        method: 'UPI',
        qr_payload: qrPayload.trim(),
      })
    );
  };

  const handleSubmitMobileMoney = () => {
    if (isDriver) {
      dispatch(driverCompleteTrip({ rideId }));
      return;
    }

    if (!mobileData.riderNumber.trim()) {
      setFormErrors({ riderNumber: 'Please enter your mobile phone number' });
      return;
    }

    dispatch(
      riderPay({
        ride_id: Number(rideId),
        method: 'MOBILE_MONEY',
        rider_number: mobileData.riderNumber.trim(),
        amount: String(totalFare),
      })
    );
  };

  const handleConfirmCash = () => {
    if (isDriver) {
      dispatch(driverCompleteTrip({ rideId }));
      return;
    }

    dispatch(
      riderPay({
        ride_id: Number(rideId),
        method: 'CASH',
      })
    );
  };

  const handlePrimaryPaymentAction = () => {
    if (riderPaymentStatus === 'loading') return;

    switch (paymentMethod) {
      case 'card':
        handleSubmitCard();
        break;
      case 'qr':
        handleSubmitQR();
        break;
      case 'mobile_money':
        handleSubmitMobileMoney();
        break;
      case 'cash':
        handleConfirmCash();
        break;
    }
  };

  const actionButtonProps = useMemo(() => {
    if (isDriver) {
      return {
        title: 'Done - Complete Ride',
        amount: formattedAmount,
        icon: 'checkmark-circle',
        variant: 'success',
        disabled: false,
      };
    }

    if (riderPaymentPaid || riderPaymentInfo?.payment_status === 'PAID') {
      return {
        title: 'Payment Completed',
        amount: formattedAmount,
        icon: 'checkmark-circle',
        variant: 'success',
        disabled: true,
      };
    }

    switch (paymentMethod) {
      case 'card':
        return {
          title: `Pay with Card`,
          amount: formattedAmount,
          icon: 'card',
          variant: 'primary',
          disabled: false,
        };
      case 'qr':
        return {
          title: 'Pay with QR Code (UPI)',
          amount: formattedAmount,
          icon: 'qr-code',
          variant: 'primary',
          disabled: false,
        };
      case 'mobile_money':
        return {
          title: 'Pay via Mobile Money',
          amount: formattedAmount,
          icon: 'phone-portrait',
          variant: 'success',
          disabled: false,
        };
      case 'cash':
        return {
          title: 'Select Cash Payment',
          amount: formattedAmount,
          icon: 'cash',
          variant: 'secondary',
          disabled: false,
        };
      default:
        return {
          title: `Pay Now`,
          amount: formattedAmount,
          icon: 'card',
          variant: 'primary',
          disabled: false,
        };
    }
  }, [paymentMethod, formattedAmount, isDriver, driverCanComplete, driverPaymentReceived, paymentInfo]);

  // Demo QR Auto-scanner helper
  const handleAutoScanDriverQR = () => {
    // If backend provided driver qr_payload in state or mock string
    const simulatedPayload =
      driverPaymentInfo?.qr_payload ||
      `eyJyaWRlX2lkIjo${rideId}LCJhbW91bnQiOiR7dG90YWxGYXJlfX0:DEMO_UPI_KEY`;

    setQrPayload(simulatedPayload);
    Alert.alert('QR Scanned!', 'Driver QR payload captured successfully. Tap "Pay with QR Code" to proceed.');
  };

  const formContent = (
    <View style={styles.formContentContainer}>
      {/* Fare Summary Card */}
      <TouchableOpacity
        activeOpacity={0.95}
        onPress={() => {
          Keyboard.dismiss();
          keyboard?.hideKeyboard?.();
        }}
        style={styles.summaryCard}
      >
        <View style={styles.summaryTopRow}>
          <View style={styles.passengerCol}>
            <Text style={styles.summaryLabel}>
              {isDriver ? 'COLLECT FARE' : 'TRIP FARE'}
            </Text>
            <Text style={styles.passengerText}>
              {passengerName} • Ride #{rideId}
            </Text>
          </View>
          <View style={styles.amountCol}>
            <Text style={styles.fareAmount}>{formattedAmount}</Text>
          </View>
        </View>

        {/* Route Details */}
        <View style={styles.routeBox}>
          <View style={styles.routeRow}>
            <View style={styles.pickupDot} />
            <Text numberOfLines={1} style={styles.routeAddress}>
              {pickup}
            </Text>
          </View>
          <View style={styles.routeLine} />
          <View style={styles.routeRow}>
            <View style={styles.dropSquare} />
            <Text numberOfLines={1} style={styles.routeAddress}>
              {destination}
            </Text>
          </View>
        </View>

        <View style={styles.tripMetaRow}>
          <View style={styles.metaItem}>
            <Icon name="speedometer" size={13} color={COLORS.textLight} />
            <Text style={styles.metaText}>{distance}</Text>
          </View>
          <View style={styles.metaItem}>
            <Icon name="time" size={13} color={COLORS.textLight} />
            <Text style={styles.metaText}>{duration}</Text>
          </View>
          <View style={styles.metaItem}>
            <Icon name="car" size={13} color={COLORS.textLight} />
            <Text style={styles.metaText}>{vehicleType}</Text>
          </View>
        </View>
      </TouchableOpacity>

      {/* Selectable Payment Methods */}
      <PaymentMethodSelector
        selectedMethod={paymentMethod}
        onSelectMethod={handleSelectMethod}
        disabled={riderPaymentStatus === 'loading'}
        isDriver={isDriver}
      />

      {/* Method 1: CARD (Rider Only) */}
      {!isDriver && paymentMethod === 'card' && (
        <CardPaymentForm
          cardData={cardData}
          onChangeCardData={setCardData}
          errors={formErrors}
          disabled={riderPaymentStatus === 'loading'}
        />
      )}

      {/* Method 2: QR CODE (Driver Only) */}
      {isDriver && paymentMethod === 'qr' && (
        <QRCodePayment
          amount={totalFare}
          currency={currency}
          qrStatus={
            isDriver
              ? driverCanComplete || driverPaymentReceived || paymentInfo?.payment_status === 'PAID'
                ? 'success'
                : 'pending'
              : riderPaymentStatus === 'success'
              ? 'success'
              : riderPaymentStatus === 'failed'
              ? 'failed'
              : 'pending'
          }
          qrPayload={isDriver ? driverPaymentInfo?.qr_payload || '' : qrPayload}
          onChangeQrPayload={setQrPayload}
          isDriver={isDriver}
          onScanDemo={handleAutoScanDriverQR}
          onCheckStatus={() => {
            dispatch(isDriver ? driverGetPaymentInfo({ rideId }) : riderGetPaymentInfo({ rideId }));
          }}
          disabled={riderPaymentStatus === 'loading'}
          error={riderPaymentError}
        />
      )}

      {/* Method 3: MOBILE MONEY */}
      {paymentMethod === 'mobile_money' && (
        <MobileMoneyForm
          amount={totalFare}
          currency={currency}
          driverPhone={driverPhone}
          driverName={driverName}
          isDriver={isDriver}
          riderNumber={mobileData.riderNumber}
          onChangeRiderNumber={(val) => {
            setMobileData((prev) => ({ ...prev, riderNumber: val }));
            setFormErrors({});
          }}
          onFocusRiderNumber={() => {
            scrollToInput('momo_rider_number');
          }}
          status={
            isDriver
              ? driverPaymentReceived || paymentInfo?.payment_status === 'PAID'
                ? 'success'
                : 'idle'
              : riderPaymentStatus === 'success'
              ? 'success'
              : 'idle'
          }
          disabled={riderPaymentStatus === 'loading'}
          error={formErrors.riderNumber || riderPaymentError}
        />
      )}

      {/* Method 4: CASH (Driver Only) */}
      {isDriver && paymentMethod === 'cash' && (
        <CashPayment
          amount={totalFare}
          currency={currency}
          note={cashNote}
          onChangeNote={setCashNote}
          isDriver={isDriver}
          status={driverRideStatus === 'completed' ? 'success' : 'idle'}
          disabled={riderPaymentStatus === 'loading'}
        />
      )}

      {/* Action Submit Button */}
      <View style={styles.btnWrapper}>
        <PaymentButton
          title={actionButtonProps.title}
          amount={actionButtonProps.amount}
          icon={actionButtonProps.icon}
          variant={actionButtonProps.variant}
          loading={riderPaymentStatus === 'loading'}
          disabled={actionButtonProps.disabled}
          onPress={handlePrimaryPaymentAction}
        />
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />

      <Header
        title={isDriver ? 'Collect Payment' : 'Payment Method'}
        showBack={true}
        onBackPress={() => {
          if (riderPaymentStatus === 'loading') return;
          navigation.goBack();
        }}
      />

      <View style={styles.keyboardContainer}>
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingBottom: Math.max(insets.bottom + 12, 24),
            },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onScrollBeginDrag={() => {
            Keyboard.dismiss();
            keyboard?.hideKeyboard?.();
          }}
        >
          <View style={{ flex: 1 }}>{formContent}</View>
        </ScrollView>
      </View>

      {/* Real-time Status Modal for Rider */}
      <PaymentStatus
        visible={
          !isDriver &&
          (riderPaymentStatus === 'success' ||
            riderPaymentStatus === 'failed' ||
            riderPaymentStatus === 'loading')
        }
        status={riderPaymentStatus === 'loading' ? 'processing' : riderPaymentStatus}
        paid={riderPaymentPaid}
        method={paymentMethod}
        amount={totalFare}
        currency={currency}
        transactionId={`RIDE_${rideId}_${Date.now()}`}
        errorMessage={riderPaymentError}
        isDriver={false}
        onClose={() => {
          if (riderPaymentStatus !== 'success' && !riderPaymentPaid) {
            dispatch(clearPaymentState());
          }
          if (riderPaymentStatus === 'success' && navigation.canGoBack()) {
            navigation.goBack();
          }
        }}
        onPrimaryAction={() => {
          if (riderTripStatus === 'completed' || riderCompletedTrip) {
            dispatch(clearPaymentState());
            navigation.replace('Rating', {
              ride_id: rideId,
              totalFare,
              currency,
            });
          } else if (navigation.canGoBack()) {
            navigation.goBack();
          }
        }}
        onRetry={() => {
          dispatch(clearPaymentState());
          handlePrimaryPaymentAction();
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
    // paddingBottom:100
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
  },
  formContentContainer: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  summaryCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.large,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: COLORS.text,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  summaryTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  passengerCol: {
    flex: 1,
  },
  summaryLabel: {
    ...TYPOGRAPHY.caption,
    fontSize: responsiveFont(10),
    fontWeight: '800',
    color: COLORS.textLight,
    letterSpacing: 0.8,
  },
  passengerText: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 2,
  },
  amountCol: {
    alignItems: 'flex-end',
  },
  fareAmount: {
    ...TYPOGRAPHY.h2,
    fontWeight: '900',
    color: COLORS.primaryDark,
  },
  routeBox: {
    backgroundColor: COLORS.inputBg,
    borderRadius: RADIUS.medium,
    padding: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pickupDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
    marginRight: SPACING.sm,
  },
  dropSquare: {
    width: 8,
    height: 8,
    borderRadius: 2,
    backgroundColor: COLORS.danger,
    marginRight: SPACING.sm,
  },
  routeLine: {
    width: 1.5,
    height: 10,
    backgroundColor: COLORS.border,
    marginLeft: 3,
    marginVertical: 2,
  },
  routeAddress: {
    flex: 1,
    ...TYPOGRAPHY.caption,
    color: COLORS.text,
    fontWeight: '600',
  },
  tripMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textLight,
    fontWeight: '600',
  },
  btnWrapper: {
    marginTop: SPACING.sm,
    marginBottom: SPACING.md,
  },
});

export default PaymentMethodScreen;
