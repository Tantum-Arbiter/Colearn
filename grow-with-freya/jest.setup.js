global.__DEV__ = typeof global.__DEV__ === 'boolean' ? global.__DEV__ : false;

// Mock react-native-worklets first (must be before reanimated)
jest.mock('react-native-worklets', () => ({
  __esModule: true,
  default: {},
}));

// Mock react-native-reanimated
jest.mock('react-native-reanimated', () => {
  const View = require('react-native').View;
  const Text = require('react-native').Text;
  const ScrollView = require('react-native').ScrollView;
  const Image = require('react-native').Image;

  // Chainable builder for entering/exiting layout animations (FadeIn.duration(300).delay(100)...)
  const createAnimationBuilder = () => {
    const builder = {};
    ['duration', 'delay', 'easing', 'springify', 'damping', 'stiffness', 'withInitialValues', 'withCallback', 'build'].forEach((method) => {
      builder[method] = () => builder;
    });
    return builder;
  };

  return {
    __esModule: true,
    default: {
      View: View,
      Text: Text,
      ScrollView: ScrollView,
      Image: Image,
      createAnimatedComponent: (component) => component,
      call: () => {},
    },
    View: View,
    Text: Text,
    ScrollView: ScrollView,
    Image: Image,
    createAnimatedComponent: (component) => component,
    useSharedValue: jest.fn((initial = 0) => ({ value: initial })),
    useAnimatedStyle: jest.fn(() => ({})),
    useAnimatedScrollHandler: jest.fn(() => jest.fn()),
    useAnimatedProps: jest.fn(() => ({})),
    withTiming: jest.fn((value, _config, callback) => {
      if (typeof callback === 'function') callback(true);
      return value;
    }),
    withSpring: jest.fn((value) => value),
    withDecay: jest.fn((value) => value),
    withDelay: jest.fn((delay, animation) => animation),
    withSequence: jest.fn((...values) => values[values.length - 1]),
    withRepeat: jest.fn((value) => value),
    cancelAnimation: jest.fn(),
    runOnJS: jest.fn((fn) => fn),
    runOnUI: jest.fn((fn) => fn),
    interpolate: jest.fn((value, inputRange, outputRange) => outputRange[0]),
    Extrapolate: { CLAMP: 'clamp' },
    FadeIn: createAnimationBuilder(),
    FadeOut: createAnimationBuilder(),
    FadeInUp: createAnimationBuilder(),
    FadeInDown: createAnimationBuilder(),
    FadeOutUp: createAnimationBuilder(),
    FadeOutDown: createAnimationBuilder(),
    SlideInUp: createAnimationBuilder(),
    SlideInDown: createAnimationBuilder(),
    SlideInLeft: createAnimationBuilder(),
    SlideInRight: createAnimationBuilder(),
    SlideOutUp: createAnimationBuilder(),
    SlideOutDown: createAnimationBuilder(),
    SlideOutLeft: createAnimationBuilder(),
    SlideOutRight: createAnimationBuilder(),
    Easing: {
      linear: jest.fn(),
      ease: jest.fn(),
      quad: jest.fn(),
      cubic: jest.fn(),
      poly: jest.fn(),
      sin: jest.fn(),
      circle: jest.fn(),
      exp: jest.fn(),
      elastic: jest.fn(),
      back: jest.fn(),
      bounce: jest.fn(),
      bezier: jest.fn(),
      in: jest.fn(),
      out: jest.fn(),
      inOut: jest.fn(),
    },
  };
});

// Mock expo modules
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  selectionAsync: jest.fn(),
  ImpactFeedbackStyle: {
    Light: 'light',
    Medium: 'medium',
    Heavy: 'heavy',
  },
  NotificationFeedbackType: {
    Success: 'success',
    Warning: 'warning',
    Error: 'error',
  },
}));

jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children, colors, ...props }) => {
    const React = require('react');
    const { View } = require('react-native');
    return React.createElement(View, {
      ...props,
      testID: props.testID || 'linear-gradient',
      colors: colors
    }, children);
  },
}));

jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(),
  hideAsync: jest.fn(),
  setOptions: jest.fn(),
}));

jest.mock('expo-font', () => ({
  loadAsync: jest.fn(),
}));

// Mock expo-file-system (Paths, Directory, File classes, and the legacy calls)
jest.mock('expo-file-system', () => {
  const mockFile = {
    exists: false,
    uri: 'file:///mock-file-uri',
    delete: jest.fn(),
    move: jest.fn(),
    copy: jest.fn(),
  };

  const mockDirectory = {
    exists: false,
    uri: 'file:///mock-document-directory/voice-recordings/',
    create: jest.fn(),
    delete: jest.fn(),
  };

  return {
    documentDirectory: 'file:///mock-document-directory/',
    cacheDirectory: 'file:///mock-cache-directory/',
    makeDirectoryAsync: jest.fn(() => Promise.resolve()),
    getInfoAsync: jest.fn(() => Promise.resolve({ exists: false, isDirectory: false })),
    readAsStringAsync: jest.fn(() => Promise.resolve('')),
    writeAsStringAsync: jest.fn(() => Promise.resolve()),
    deleteAsync: jest.fn(() => Promise.resolve()),
    moveAsync: jest.fn(() => Promise.resolve()),
    copyAsync: jest.fn(() => Promise.resolve()),
    readDirectoryAsync: jest.fn(() => Promise.resolve([])),
    downloadAsync: jest.fn(() => Promise.resolve({ uri: '' })),
    EncodingType: {
      UTF8: 'utf8',
      Base64: 'base64',
    },
    FileSystemUploadType: {
      BINARY_CONTENT: 0,
      MULTIPART: 1,
    },
    Paths: {
      document: 'file:///mock-document-directory/',
      cache: 'file:///mock-cache-directory/',
    },
    Directory: jest.fn(() => mockDirectory),
    File: jest.fn(() => mockFile),
  };
});

// Mock expo-audio (modern Expo audio API)
jest.mock('expo-audio', () => {
  const mockPlayer = {
    play: jest.fn(),
    pause: jest.fn(),
    remove: jest.fn(),
    release: jest.fn(),
    seekTo: jest.fn(),
    setVolume: jest.fn(),
    setLoop: jest.fn(),
    setRate: jest.fn(),
    currentTime: 0,
    duration: 30,
    playing: false,
    volume: 1,
    loop: false,
    isLoaded: true,
    addListener: jest.fn(() => ({ remove: jest.fn() })),
  };

  const mockRecorder = {
    prepareToRecordAsync: jest.fn(),
    startAsync: jest.fn(),
    stopAsync: jest.fn(),
    record: jest.fn(),
    stop: jest.fn(),
    uri: 'mock://recording.m4a',
    isRecording: false,
  };

  return {
    createAudioPlayer: jest.fn(() => mockPlayer),
    // callers chain .catch() on this, so it has to return a promise
    setAudioModeAsync: jest.fn(() => Promise.resolve()),
    AudioPlayer: jest.fn(),
    useAudioRecorder: jest.fn(() => mockRecorder),
    // polled by use-breath-detector; without it any screen that reaches the
    // breath detector throws "useAudioRecorderState is not a function"
    useAudioRecorderState: jest.fn(() => ({
      isRecording: false,
      metering: undefined,
      durationMillis: 0,
      mediaServicesDidReset: false,
      url: null,
    })),
    RecordingPresets: {
      HIGH_QUALITY: {
        extension: '.m4a',
        outputFormat: 'aac',
        audioEncoder: 'aac',
        sampleRate: 44100,
        numberOfChannels: 2,
        bitRate: 128000,
      },
    },
    AudioModule: {
      requestRecordingPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
      getRecordingPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
    },
  };
});

// Mock @expo/vector-icons
jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { View } = require('react-native');

  const createIconComponent = (name) => {
    const IconComponent = ({ name: iconName, size = 24, color = '#000', testID, ...props }) => {
      return React.createElement(View, {
        ...props,
        testID: testID || `icon-${name}-${iconName}`,
        children: iconName || name,
        style: { fontSize: size, color },
        size,
        color
      });
    };

    IconComponent.displayName = `${name}Icon`;
    return IconComponent;
  };

  return {
    Ionicons: createIconComponent('Ionicons'),
    AntDesign: createIconComponent('AntDesign'),
    MaterialIcons: createIconComponent('MaterialIcons'),
    FontAwesome: createIconComponent('FontAwesome'),
    FontAwesome5: createIconComponent('FontAwesome5'),
    Entypo: createIconComponent('Entypo'),
    Feather: createIconComponent('Feather'),
    MaterialCommunityIcons: createIconComponent('MaterialCommunityIcons'),
  };
});

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
}));

// Mock react-native-safe-area-context
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({ children }) => children,
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
  useSafeAreaFrame: () => ({ x: 0, y: 0, width: 375, height: 812 }),
}));

// Mock custom hooks
jest.mock('@/hooks/use-theme-color', () => ({
  useThemeColor: () => '#000000',
}));

// Mock useAccessibility hook
jest.mock('@/hooks/use-accessibility', () => ({
  useAccessibility: () => ({
    textSizeScale: 1.0,
    scaledFontSize: (size) => size,
    scaledButtonSize: (size) => size,
    scaledPadding: (padding) => padding,
    isTablet: false,
    contentMaxWidth: 375,
    fontSizes: {
      tiny: 12,
      small: 14,
      body: 16,
      subtitle: 18,
      title: 24,
      largeTitle: 34,
    },
    buttonSizes: {
      small: 36,
      medium: 44,
      large: 56,
    },
  }),
  TABLET_CONTENT_MAX_WIDTH: 500,
  TEXT_SIZE_OPTIONS: [
    { labelKey: 'common.small', value: 0.85 },
    { labelKey: 'common.default', value: 1.0 },
    { labelKey: 'common.large', value: 1.15 },
    { labelKey: 'common.extraLarge', value: 1.3 },
  ],
  getBaseScaledSize: (baseSize, scale) => Math.round(baseSize * scale),
}));

// Mock story transition context
jest.mock('@/contexts/story-transition-context', () => ({
  useStoryTransition: jest.fn(() => ({
    isTransitioning: false,
    selectedStoryId: null,
    selectedStory: null,
    cardPosition: null,
    startTransition: jest.fn(),
    completeTransition: jest.fn(),
    transitionScale: { value: 1 },
    transitionX: { value: 0 },
    transitionY: { value: 0 },
    transitionOpacity: { value: 1 },
    transitionAnimatedStyle: {},
  })),
  StoryTransitionProvider: ({ children }) => children,
}));

// Mock global sound context
jest.mock('@/contexts/global-sound-context', () => ({
  useGlobalSound: jest.fn(() => ({
    isMuted: false,
    volume: 0.6,
    isPlaying: true,
    isLoaded: true,
    toggleMute: jest.fn(),
    setVolume: jest.fn(),
    play: jest.fn(),
    pause: jest.fn(),
    stop: jest.fn(),
  })),
  GlobalSoundProvider: ({ children }) => children,
}));

// Mock SafeAreaProvider
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 44, left: 0, right: 0, bottom: 34 }),
  SafeAreaView: ({ children }) => children,
}));

// Mock app store
jest.mock('@/store/app-store', () => ({
  useAppStore: jest.fn((selector) => {
    const state = {
    isAppReady: true,
    hasCompletedOnboarding: true,
    currentChildId: null,
    currentScreen: 'main-menu',
    isLoading: false,
    shouldReturnToMainMenu: false,
    subscriptionTier: 'free',
    _devSubscriptionOverride: null,
    getEffectiveTier: () => 'free',
    readStoryIds: [],
    finishedStoryIds: [],
    challengeCounts: {},
    earnedAchievementIds: [],
    userAvatarType: null,
    backgroundAnimationState: {
      cloudFloat1: 0,
      cloudFloat2: 0,
      rocketFloat1: 0,
      rocketFloat2: 0,
    },
    setAppReady: jest.fn(),
    setOnboardingComplete: jest.fn(),
    setCurrentChild: jest.fn(),
    setCurrentScreen: jest.fn(),
    setLoading: jest.fn(),
    setShowLoginAfterOnboarding: jest.fn(),
    setSubscriptionTier: jest.fn(),
    setDevSubscriptionOverride: jest.fn(),
    requestReturnToMainMenu: jest.fn(),
    clearReturnToMainMenu: jest.fn(),
    updateBackgroundAnimationState: jest.fn(),
    textSizeScale: 1.0,
    setTextSizeScale: jest.fn(),
    childAgeInMonths: 24,
    markStoryAsRead: jest.fn(),
    recordReadingSession: jest.fn(),
    favoriteStoryIds: [],
    toggleFavoriteStory: jest.fn(),
    storyProgress: {},
    useStoryGarden: false,
    setStoryProgress: jest.fn(),
    markStoryCompleted: jest.fn(),
    clearStoryProgress: jest.fn(),
    getContinueReadingStoryId: () => null,
    setUseStoryGarden: jest.fn(),
    };
    return typeof selector === 'function' ? selector(state) : state;
  }),
  BASIC_TIER_INSTRUMENTS: ['flute', 'recorder', 'ocarina'],
}));

// Image imports are handled by moduleNameMapper in jest.config.js

// Mock ThemedText component - using correct path from root
jest.mock('./components/themed-text', () => ({
  ThemedText: ({ children, ...props }) => {
    const React = require('react');
    const { Text } = require('react-native');
    return React.createElement(Text, props, children);
  },
}));

// Mock react-native-svg -use actual React components so memo() wrappers work
jest.mock('react-native-svg', () => {
  const React = require('react');
  const { View } = require('react-native');
  const mockComponent = (name) => {
    const C = (props) => React.createElement(View, { ...props, testID: `svg-${name}` });
    C.displayName = name;
    return C;
  };
  return {
    __esModule: true,
    default: mockComponent('Svg'),
    SvgXml: mockComponent('SvgXml'),
    Svg: mockComponent('Svg'),
    Circle: mockComponent('Circle'),
    Ellipse: mockComponent('Ellipse'),
    G: mockComponent('G'),
    Text: mockComponent('Text'),
    TSpan: mockComponent('TSpan'),
    TextPath: mockComponent('TextPath'),
    Path: mockComponent('Path'),
    Polygon: mockComponent('Polygon'),
    Polyline: mockComponent('Polyline'),
    Line: mockComponent('Line'),
    Rect: mockComponent('Rect'),
    Use: mockComponent('Use'),
    Image: mockComponent('Image'),
    Symbol: mockComponent('Symbol'),
    Defs: mockComponent('Defs'),
    LinearGradient: mockComponent('LinearGradient'),
    RadialGradient: mockComponent('RadialGradient'),
    Stop: mockComponent('Stop'),
    ClipPath: mockComponent('ClipPath'),
    Pattern: mockComponent('Pattern'),
    Mask: mockComponent('Mask'),
    Filter: mockComponent('Filter'),
    FeGaussianBlur: mockComponent('FeGaussianBlur'),
    FeDropShadow: mockComponent('FeDropShadow'),
  };
});

// Mock React Native's Animated API
jest.mock('react-native', () => {
  const RN = jest.requireActual('react-native');

  RN.Animated = {
    ...RN.Animated,
    timing: jest.fn(() => ({
      start: jest.fn(),
      stop: jest.fn(),
      reset: jest.fn(),
    })),
    spring: jest.fn(() => ({
      start: jest.fn(),
      stop: jest.fn(),
      reset: jest.fn(),
    })),
    decay: jest.fn(() => ({
      start: jest.fn(),
      stop: jest.fn(),
      reset: jest.fn(),
    })),
    Value: jest.fn(() => ({
      setValue: jest.fn(),
      addListener: jest.fn(),
      removeListener: jest.fn(),
      removeAllListeners: jest.fn(),
      stopAnimation: jest.fn(),
      resetAnimation: jest.fn(),
      interpolate: jest.fn(() => ({
        setValue: jest.fn(),
        addListener: jest.fn(),
        removeListener: jest.fn(),
        removeAllListeners: jest.fn(),
        stopAnimation: jest.fn(),
        resetAnimation: jest.fn(),
      })),
    })),
  };

  return RN;
});

// Mock the owl guide context: no guide is due, nothing is talking
jest.mock('./contexts/owl-guide-context', () => ({
  OwlGuideProvider: ({ children }) => children,
  useOwlGuide: () => ({
    isLoaded: true,
    completedGuides: [],
    lastResetTimestamp: 0,
    activeGuide: null,
    stepIndex: 0,
    startGuide: jest.fn(),
    nextStep: jest.fn(),
    skipGuide: jest.fn(),
    completeGuide: jest.fn(),
    dismissGuide: jest.fn(),
    shouldShowGuide: jest.fn().mockReturnValue(false),
    resetGuides: jest.fn().mockResolvedValue(undefined),
  }),
}));

// Mock react-native-purchases (RevenueCat)
jest.mock('react-native-purchases', () => ({
  __esModule: true,
  default: {
    configure: jest.fn().mockResolvedValue(undefined),
    setLogLevel: jest.fn(),
    getOfferings: jest.fn().mockResolvedValue({ current: null }),
    purchasePackage: jest.fn().mockResolvedValue({ customerInfo: { entitlements: { active: {} } } }),
    getCustomerInfo: jest.fn().mockResolvedValue({ entitlements: { active: {} } }),
    restorePurchases: jest.fn().mockResolvedValue({ entitlements: { active: {} } }),
    addCustomerInfoUpdateListener: jest.fn(),
    checkTrialOrIntroductoryPriceEligibility: jest.fn().mockResolvedValue({}),
    logIn: jest.fn().mockResolvedValue({ customerInfo: { entitlements: { active: {} } }, created: false }),
    logOut: jest.fn().mockResolvedValue({ entitlements: { active: {} } }),
  },
  LOG_LEVEL: { DEBUG: 4, INFO: 3, WARN: 2, ERROR: 1 },
  PURCHASES_ERROR_CODE: { PURCHASE_CANCELLED_ERROR: 1 },
  INTRO_ELIGIBILITY_STATUS: {
    INTRO_ELIGIBILITY_STATUS_UNKNOWN: 0,
    INTRO_ELIGIBILITY_STATUS_INELIGIBLE: 1,
    INTRO_ELIGIBILITY_STATUS_ELIGIBLE: 2,
    INTRO_ELIGIBILITY_STATUS_NO_INTRO_OFFER_EXISTS: 3,
  },
}));

// Mock console methods to reduce noise in tests
global.console = {
  ...console,
  // Uncomment to ignore specific console methods in tests
  // log: jest.fn(),
  // debug: jest.fn(),
  // info: jest.fn(),
  // warn: jest.fn(),
  // error: jest.fn(),
};
