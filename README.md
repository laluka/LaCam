# LaCam - La Camera

A beautiful, frontend-only camera app that mirrors your camera feed with smooth aspect ratio adaptation, funky lens effects, drawing capabilities, and text overlays.

## Features

- **Camera Mirroring**: Real-time mirrored camera feed
- **Aspect Ratios**: Smooth adaptation between 16:9 and 1:1 ratios
- **Lens Effects**: 
  - Vintage
  - Sepia
  - Black & White
  - Vibrant
  - Cool Tone
  - Warm Tone
  - Blur
  - Pixelate
  - Invert
  - Posterize
- **Drawing Tools**: Draw on your images with customizable brush size and color
- **Text Overlays**: Add and position text on your images
- **Save Options**: 
  - Save clean image (PNG/JPG)
  - Save drawn image with all overlays (PNG/JPG)
  - Copy to clipboard (both clean and drawn versions)

## Usage

1. Open `index.html` in a modern web browser
2. Grant camera permissions when prompted
3. Use the controls to:
   - Switch between 16:9 and 1:1 aspect ratios
   - Apply lens effects
   - Draw on the canvas
   - Add text overlays
   - Save or copy your images

## Browser Requirements

- Modern browser with WebRTC support
- Camera access permissions
- Clipboard API support (for copy functionality)

## Notes

- The camera feed is automatically mirrored for a natural selfie experience
- Text overlays can be dragged around and double-clicked to remove
- All processing is done client-side - no data is sent to any server

