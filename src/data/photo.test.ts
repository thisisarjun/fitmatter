import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { choosePhoto, takePhoto } from './photo';

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock('expo-image-manipulator', () => ({
  manipulateAsync: jest.fn(),
  SaveFormat: { JPEG: 'jpeg' },
}));

const picker = jest.mocked(ImagePicker);
const manipulator = jest.mocked(ImageManipulator);
const picked = { canceled: false, assets: [{ uri: 'file://big.jpg', width: 3000, height: 2000 }] } as ImagePicker.ImagePickerResult;

beforeEach(() => {
  jest.resetAllMocks();
  picker.requestCameraPermissionsAsync.mockResolvedValue({ granted: true } as ImagePicker.PermissionResponse);
  picker.launchImageLibraryAsync.mockResolvedValue(picked);
});

describe('photo', () => {
  it('resizes a large photo and returns its base64', async () => {
    manipulator.manipulateAsync.mockResolvedValue({ uri: 'file://small.jpg', base64: 'abc', width: 1024, height: 683 });
    expect(await choosePhoto()).toEqual({ uri: 'file://small.jpg', base64: 'abc' });
    expect(manipulator.manipulateAsync.mock.calls[0][1]).toEqual([{ resize: { width: 1024 } }]);
  });

  it('throws when the re-saved photo has no base64', async () => {
    manipulator.manipulateAsync.mockResolvedValue({ uri: 'file://small.jpg', width: 1, height: 1 });
    await expect(choosePhoto()).rejects.toThrow();
  });

  it('throws when the picker or manipulator fails', async () => {
    picker.launchImageLibraryAsync.mockRejectedValue(new Error('unreadable'));
    await expect(choosePhoto()).rejects.toThrow();
    manipulator.manipulateAsync.mockRejectedValue(new Error('disk full'));
    picker.launchImageLibraryAsync.mockResolvedValue(picked);
    await expect(choosePhoto()).rejects.toThrow();
  });

  it('reports a canceled pick and a denied camera', async () => {
    picker.launchImageLibraryAsync.mockResolvedValue({ canceled: true, assets: null });
    expect(await choosePhoto()).toBe('canceled');
    picker.requestCameraPermissionsAsync.mockResolvedValue({ granted: false } as ImagePicker.PermissionResponse);
    expect(await takePhoto()).toBe('denied');
  });
});
