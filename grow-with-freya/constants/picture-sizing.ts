import { Platform } from 'react-native';
import type { ImageProps } from 'expo-image';

export const SCREEN_PICTURE: Pick<ImageProps, 'allowDownscaling'> = Platform.OS === 'android' ? {} : { allowDownscaling: false };
