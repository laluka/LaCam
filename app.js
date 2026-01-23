class LaCam {
    constructor() {
        this.video = null;
        this.videoCanvas = document.getElementById('videoCanvas');
        this.drawCanvas = document.getElementById('drawCanvas');
        this.videoCtx = this.videoCanvas.getContext('2d');
        this.drawCtx = this.drawCanvas.getContext('2d');
        this.textOverlays = document.getElementById('textOverlays');
        
        this.currentRatio = '16x9';
        this.currentFilter = 'none';
        this.currentLens = 'none';
        this.isDrawing = false;
        this.isTextMode = false;
        this.brushSize = 5;
        this.brushColor = '#000000';
        this.textOverlayElements = [];
        this.selectedTextOverlay = null;
        this.animationFrame = null;
        this.isFrozen = false;
        this.frozenImage = null;
        this.autoCaptureInterval = null;
        this.isAutoCapturing = false;
        this.captureDelay = 1; // seconds
        this.capturedImages = [];
        this.selectedImage = null; // Currently selected gallery image
        this.selectedImageDataUrl = null;
        this.selectedImageElement = null; // Cached image element for rendering
        
        this.init();
    }
    
    async init() {
        await this.setupCamera();
        this.setupEventListeners();
        this.setupCanvas();
        this.startRenderLoop();
        
        // Initialize delay display
        document.getElementById('delayValue').textContent = this.captureDelay;
    }
    
    async setupCamera() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ 
                video: { 
                    facingMode: 'user',
                    width: { ideal: 1920 },
                    height: { ideal: 1080 }
                } 
            });
            this.video = document.createElement('video');
            this.video.srcObject = stream;
            this.video.play();
            this.video.setAttribute('playsinline', 'true');
        } catch (error) {
            console.error('Error accessing camera:', error);
            alert('Unable to access camera. Please ensure permissions are granted.');
        }
    }
    
    setupCanvas() {
        const container = document.querySelector('.canvas-container');
        const updateCanvasSize = () => {
            const rect = container.getBoundingClientRect();
            this.videoCanvas.width = rect.width;
            this.videoCanvas.height = rect.height;
            this.drawCanvas.width = rect.width;
            this.drawCanvas.height = rect.height;
        };
        
        updateCanvasSize();
        window.addEventListener('resize', updateCanvasSize);
    }
    
    setupEventListeners() {
        // Aspect ratio
        document.getElementById('ratio16x9').addEventListener('click', () => this.setRatio('16x9'));
        document.getElementById('ratio1x1').addEventListener('click', () => this.setRatio('1x1'));
        
        // Filters
        document.getElementById('filterSelect').addEventListener('change', (e) => {
            this.currentFilter = e.target.value;
            if (this.isFrozen) {
                this.capturePhoto(); // Re-capture with new filter
            }
        });
        
        // Lenses
        document.getElementById('lensSelect').addEventListener('change', (e) => {
            this.currentLens = e.target.value;
            if (this.isFrozen) {
                this.capturePhoto(); // Re-capture with new lens
            }
        });
        
        // Capture
        document.getElementById('captureBtn').addEventListener('click', () => this.capturePhoto());
        document.getElementById('unfreezeBtn').addEventListener('click', () => this.unfreeze());
        
        // Auto-capture delay
        document.getElementById('captureDelay').addEventListener('input', (e) => {
            this.captureDelay = parseFloat(e.target.value);
            document.getElementById('delayValue').textContent = this.captureDelay;
        });
        
        // Auto-capture toggle
        document.getElementById('autoCaptureBtn').addEventListener('click', () => this.toggleAutoCapture());
        
        // Wipe all
        document.getElementById('wipeAllBtn').addEventListener('click', () => this.wipeAll());
        
        // Drawing
        document.getElementById('drawMode').addEventListener('click', () => this.toggleDrawMode());
        document.getElementById('textMode').addEventListener('click', () => this.toggleTextMode());
        document.getElementById('clearDraw').addEventListener('click', () => this.clearDrawing());
        
        document.getElementById('brushSize').addEventListener('input', (e) => {
            this.brushSize = parseInt(e.target.value);
            document.getElementById('brushSizeValue').textContent = this.brushSize;
        });
        
        document.getElementById('brushColor').addEventListener('change', (e) => {
            this.brushColor = e.target.value;
        });
        
        // Text controls
        document.getElementById('textSize').addEventListener('input', (e) => {
            document.getElementById('textSizeValue').textContent = e.target.value;
        });
        
        // Drawing canvas events
        this.drawCanvas.addEventListener('mousedown', (e) => this.startDraw(e));
        this.drawCanvas.addEventListener('mousemove', (e) => this.draw(e));
        this.drawCanvas.addEventListener('mouseup', () => this.stopDraw());
        this.drawCanvas.addEventListener('mouseleave', () => this.stopDraw());
        
        // Touch events for mobile
        this.drawCanvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.startDraw(this.getTouchEvent(e));
        });
        this.drawCanvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
            this.draw(this.getTouchEvent(e));
        });
        this.drawCanvas.addEventListener('touchend', (e) => {
            e.preventDefault();
            this.stopDraw();
        });
        
        // Save buttons
        document.getElementById('saveCleanPNG').addEventListener('click', () => this.saveImage('clean', 'png'));
        document.getElementById('saveCleanJPG').addEventListener('click', () => this.saveImage('clean', 'jpg'));
        document.getElementById('saveDrawnPNG').addEventListener('click', () => this.saveImage('drawn', 'png'));
        document.getElementById('saveDrawnJPG').addEventListener('click', () => this.saveImage('drawn', 'jpg'));
        document.getElementById('copyClean').addEventListener('click', () => this.copyToClipboard('clean'));
        document.getElementById('copyDrawn').addEventListener('click', () => this.copyToClipboard('drawn'));
        
        // Text modal
        document.getElementById('addTextBtn').addEventListener('click', () => this.addTextToCanvas());
        document.getElementById('cancelTextBtn').addEventListener('click', () => this.closeTextModal());
        
        // Close modal on Escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.isTextMode) {
                this.closeTextModal();
            }
        });
        
        // Close modal when clicking outside
        document.getElementById('textInputModal').addEventListener('click', (e) => {
            if (e.target.id === 'textInputModal') {
                this.closeTextModal();
            }
        });
        
        // Submit text on Enter key
        document.getElementById('textInput').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                this.addTextToCanvas();
            }
        });
    }
    
    setRatio(ratio) {
        this.currentRatio = ratio;
        const container = document.querySelector('.canvas-container');
        
        if (ratio === '1x1') {
            container.classList.add('ratio-1x1');
            document.getElementById('ratio1x1').classList.add('active');
            document.getElementById('ratio16x9').classList.remove('active');
        } else {
            container.classList.remove('ratio-1x1');
            document.getElementById('ratio16x9').classList.add('active');
            document.getElementById('ratio1x1').classList.remove('active');
        }
        
        this.setupCanvas();
        if (this.isFrozen) {
            this.renderFrozen();
        }
    }
    
    capturePhoto() {
        if (!this.video || this.video.readyState !== this.video.HAVE_ENOUGH_DATA) {
            return;
        }
        
        const { width, height } = this.videoCanvas;
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = width;
        tempCanvas.height = height;
        const tempCtx = tempCanvas.getContext('2d');
        
        // Draw current frame with proper cropping and centering
        this.drawVideoFrame(tempCtx, tempCanvas.width, tempCanvas.height);
        
        // Apply filter
        if (this.currentFilter !== 'none') {
            const imageData = tempCtx.getImageData(0, 0, width, height);
            const processedData = this.applyFilter(tempCtx, imageData);
            tempCtx.putImageData(processedData, 0, 0);
        }
        
        // Apply lens distortion
        if (this.currentLens !== 'none') {
            this.applyLensDistortion(tempCtx, tempCanvas.width, tempCanvas.height);
        }
        
        this.frozenImage = tempCanvas;
        this.isFrozen = true;
        
        document.getElementById('captureBtn').style.display = 'none';
        document.getElementById('unfreezeBtn').style.display = 'block';
        document.getElementById('drawingGroup').style.display = 'block';
    }
    
    unfreeze() {
        // Stop auto-capture if running
        if (this.isAutoCapturing) {
            this.stopAutoCapture();
        }
        
        this.isFrozen = false;
        this.frozenImage = null;
        document.getElementById('captureBtn').style.display = 'block';
        document.getElementById('unfreezeBtn').style.display = 'none';
        document.getElementById('drawingGroup').style.display = 'none';
        this.isDrawing = false;
        this.isTextMode = false;
        document.getElementById('drawMode').classList.remove('active');
        document.getElementById('textMode').classList.remove('active');
        document.getElementById('drawControls').style.display = 'none';
        this.clearDrawing();
    }
    
    toggleAutoCapture() {
        if (this.isAutoCapturing) {
            this.stopAutoCapture();
        } else {
            this.startAutoCapture();
        }
    }
    
    startAutoCapture() {
        if (this.isFrozen) {
            alert('Please unfreeze the camera first before starting auto-capture!');
            return;
        }
        
        this.isAutoCapturing = true;
        const btn = document.getElementById('autoCaptureBtn');
        btn.textContent = 'Stop Auto-Capture';
        btn.classList.add('active');
        
        // Take first capture immediately
        this.captureToGallery();
        
        // Then set up interval
        this.autoCaptureInterval = setInterval(() => {
            this.captureToGallery();
        }, this.captureDelay * 1000);
    }
    
    stopAutoCapture() {
        this.isAutoCapturing = false;
        if (this.autoCaptureInterval) {
            clearInterval(this.autoCaptureInterval);
            this.autoCaptureInterval = null;
        }
        const btn = document.getElementById('autoCaptureBtn');
        btn.textContent = 'Start Auto-Capture';
        btn.classList.remove('active');
    }
    
    async captureToGallery() {
        if (!this.video || this.video.readyState !== this.video.HAVE_ENOUGH_DATA) {
            return;
        }
        
        const canvas = await this.getCleanImage();
        const dataUrl = canvas.toDataURL('image/png');
        
        // Create image element
        const img = document.createElement('img');
        img.src = dataUrl;
        img.className = 'gallery-image';
        img.title = 'Click to view • Double-click to copy';
        
        const imageData = { img, dataUrl };
        
        // Add click handler to select image
        img.addEventListener('click', () => {
            this.selectGalleryImage(imageData);
        });
        
        // Add double-click handler to copy to clipboard
        img.addEventListener('dblclick', async (e) => {
            e.stopPropagation();
            try {
                const blob = await this.dataURLToBlob(dataUrl);
                await navigator.clipboard.write([
                    new ClipboardItem({ [blob.type]: blob })
                ]);
                
                // Visual feedback
                img.style.opacity = '0.5';
                setTimeout(() => {
                    img.style.opacity = '1';
                }, 200);
                
                // Show temporary notification
                this.showNotification('Image copied to clipboard!');
            } catch (error) {
                console.error('Error copying to clipboard:', error);
                this.showNotification('Failed to copy to clipboard', true);
            }
        });
        
        // Add to gallery
        const gallery = document.getElementById('gallery');
        gallery.appendChild(img);
        this.capturedImages.push(imageData);
        
        // Show wipe all button if there are images
        if (this.capturedImages.length > 0) {
            document.getElementById('wipeAllBtn').style.display = 'block';
        }
        
        // Scroll to bottom to show new image
        gallery.scrollTop = gallery.scrollHeight;
    }
    
    dataURLToBlob(dataURL) {
        return new Promise((resolve) => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            const img = new Image();
            img.onload = () => {
                canvas.width = img.width;
                canvas.height = img.height;
                ctx.drawImage(img, 0, 0);
                canvas.toBlob((blob) => {
                    resolve(blob);
                }, 'image/png');
            };
            img.src = dataURL;
        });
    }
    
    selectGalleryImage(imageData) {
        // Deselect previous image
        if (this.selectedImage) {
            this.selectedImage.img.classList.remove('selected');
        }
        
        // Select new image
        this.selectedImage = imageData;
        this.selectedImageDataUrl = imageData.dataUrl;
        imageData.img.classList.add('selected');
        
        // Load and cache the image element
        this.selectedImageElement = new Image();
        this.selectedImageElement.src = imageData.dataUrl;
        
        // Show back to camera button
        this.showBackToCameraButton();
        
        // Unfreeze if frozen (to show selected image)
        if (this.isFrozen) {
            this.isFrozen = false;
            this.frozenImage = null;
            document.getElementById('captureBtn').style.display = 'block';
            document.getElementById('unfreezeBtn').style.display = 'none';
            document.getElementById('drawingGroup').style.display = 'none';
        }
    }
    
    deselectGalleryImage() {
        if (this.selectedImage) {
            this.selectedImage.img.classList.remove('selected');
            this.selectedImage = null;
            this.selectedImageDataUrl = null;
            this.selectedImageElement = null;
        }
        this.hideBackToCameraButton();
    }
    
    showBackToCameraButton() {
        let backBtn = document.getElementById('backToCameraBtn');
        if (!backBtn) {
            backBtn = document.createElement('button');
            backBtn.id = 'backToCameraBtn';
            backBtn.className = 'btn btn-secondary';
            backBtn.textContent = '← Back to Camera';
            backBtn.style.marginTop = '10px';
            backBtn.style.width = '100%';
            backBtn.addEventListener('click', () => this.deselectGalleryImage());
            const captureGroup = document.querySelector('.control-group');
            const captureBtn = document.getElementById('captureBtn');
            captureBtn.parentElement.insertBefore(backBtn, captureBtn.nextSibling);
        }
        backBtn.style.display = 'block';
    }
    
    hideBackToCameraButton() {
        const backBtn = document.getElementById('backToCameraBtn');
        if (backBtn) {
            backBtn.style.display = 'none';
        }
    }
    
    wipeAll() {
        if (this.capturedImages.length === 0) return;
        
        if (confirm(`Are you sure you want to delete all ${this.capturedImages.length} captured images?`)) {
            // Deselect if selected image is being deleted
            this.deselectGalleryImage();
            
            const gallery = document.getElementById('gallery');
            gallery.innerHTML = '';
            this.capturedImages = [];
            document.getElementById('wipeAllBtn').style.display = 'none';
        }
    }
    
    showNotification(message, isError = false) {
        // Remove existing notification if any
        const existing = document.getElementById('notification');
        if (existing) {
            existing.remove();
        }
        
        const notification = document.createElement('div');
        notification.id = 'notification';
        notification.className = isError ? 'notification error' : 'notification';
        notification.textContent = message;
        document.body.appendChild(notification);
        
        // Animate in
        setTimeout(() => {
            notification.classList.add('show');
        }, 10);
        
        // Remove after 2 seconds
        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => {
                notification.remove();
            }, 300);
        }, 2000);
    }
    
    drawVideoFrame(ctx, targetWidth, targetHeight) {
        if (!this.video || this.video.readyState !== this.video.HAVE_ENOUGH_DATA) {
            return;
        }
        
        const videoWidth = this.video.videoWidth;
        const videoHeight = this.video.videoHeight;
        
        if (videoWidth === 0 || videoHeight === 0) return;
        
        // Calculate aspect ratios
        const videoAspect = videoWidth / videoHeight;
        const targetAspect = targetWidth / targetHeight;
        
        let sourceX = 0, sourceY = 0, sourceWidth = videoWidth, sourceHeight = videoHeight;
        let destX = 0, destY = 0, destWidth = targetWidth, destHeight = targetHeight;
        
        // Crop and center the video to fit the target aspect ratio
        if (videoAspect > targetAspect) {
            // Video is wider - crop width (centered horizontally)
            sourceWidth = videoHeight * targetAspect;
            sourceX = (videoWidth - sourceWidth) / 2;
        } else {
            // Video is taller - crop height (centered vertically)
            sourceHeight = videoWidth / targetAspect;
            sourceY = (videoHeight - sourceHeight) / 2;
        }
        
        // After cropping, source aspect should match target aspect
        // Fill the entire canvas - the cropped source will fit perfectly
        // But calculate to ensure proper centering in case of floating point precision
        const scaleX = targetWidth / sourceWidth;
        const scaleY = targetHeight / sourceHeight;
        const scale = Math.min(scaleX, scaleY);
        
        destWidth = sourceWidth * scale;
        destHeight = sourceHeight * scale;
        destX = (targetWidth - destWidth) / 2;
        destY = (targetHeight - destHeight) / 2;
        
        // Draw mirrored and centered
        ctx.save();
        ctx.scale(-1, 1);
        ctx.drawImage(
            this.video,
            sourceX, sourceY, sourceWidth, sourceHeight,
            -(destX + destWidth), destY, destWidth, destHeight
        );
        ctx.restore();
    }
    
    toggleDrawMode() {
        if (!this.isFrozen) {
            alert('Please take a photo first before drawing!');
            return;
        }
        
        this.isDrawing = !this.isDrawing;
        this.isTextMode = false;
        const drawBtn = document.getElementById('drawMode');
        const textBtn = document.getElementById('textMode');
        const drawControls = document.getElementById('drawControls');
        
        if (this.isDrawing) {
            drawBtn.classList.add('active');
            textBtn.classList.remove('active');
            drawControls.style.display = 'block';
            this.drawCanvas.style.cursor = 'crosshair';
        } else {
            drawBtn.classList.remove('active');
            drawControls.style.display = 'none';
            this.drawCanvas.style.cursor = 'default';
        }
    }
    
    toggleTextMode() {
        if (!this.isFrozen) {
            alert('Please take a photo first before adding text!');
            return;
        }
        
        this.isTextMode = !this.isTextMode;
        this.isDrawing = false;
        const textBtn = document.getElementById('textMode');
        const drawBtn = document.getElementById('drawMode');
        const drawControls = document.getElementById('drawControls');
        
        if (this.isTextMode) {
            textBtn.classList.add('active');
            drawBtn.classList.remove('active');
            drawControls.style.display = 'none';
            document.getElementById('textInputModal').style.display = 'flex';
            document.getElementById('textInput').focus();
        } else {
            textBtn.classList.remove('active');
            this.closeTextModal();
        }
    }
    
    closeTextModal() {
        document.getElementById('textInputModal').style.display = 'none';
        document.getElementById('textInput').value = '';
        this.isTextMode = false;
        document.getElementById('textMode').classList.remove('active');
    }
    
    getTouchEvent(e) {
        const touch = e.touches[0] || e.changedTouches[0];
        const rect = this.drawCanvas.getBoundingClientRect();
        return {
            clientX: touch.clientX,
            clientY: touch.clientY,
            offsetX: touch.clientX - rect.left,
            offsetY: touch.clientY - rect.top
        };
    }
    
    startDraw(e) {
        if (!this.isDrawing || !this.isFrozen) return;
        this.isDrawingActive = true;
        const rect = this.drawCanvas.getBoundingClientRect();
        const x = e.offsetX || (e.clientX - rect.left);
        const y = e.offsetY || (e.clientY - rect.top);
        
        this.drawCtx.beginPath();
        this.drawCtx.moveTo(x, y);
    }
    
    draw(e) {
        if (!this.isDrawing || !this.isDrawingActive || !this.isFrozen) return;
        
        const rect = this.drawCanvas.getBoundingClientRect();
        const x = e.offsetX || (e.clientX - rect.left);
        const y = e.offsetY || (e.clientY - rect.top);
        
        this.drawCtx.lineTo(x, y);
        this.drawCtx.strokeStyle = this.brushColor;
        this.drawCtx.lineWidth = this.brushSize;
        this.drawCtx.lineCap = 'round';
        this.drawCtx.lineJoin = 'round';
        this.drawCtx.stroke();
    }
    
    stopDraw() {
        this.isDrawingActive = false;
    }
    
    clearDrawing() {
        this.drawCtx.clearRect(0, 0, this.drawCanvas.width, this.drawCanvas.height);
        // Clear text overlays
        this.textOverlays.innerHTML = '';
        this.textOverlayElements = [];
    }
    
    addTextToCanvas() {
        const text = document.getElementById('textInput').value.trim();
        if (!text) return;
        
        const size = parseInt(document.getElementById('textSize').value);
        const color = document.getElementById('textColor').value;
        
        const textEl = document.createElement('div');
        textEl.className = 'text-overlay';
        textEl.textContent = text;
        textEl.style.fontSize = `${size}px`;
        textEl.style.color = color;
        textEl.style.left = '50%';
        textEl.style.top = '50%';
        textEl.style.transform = 'translate(-50%, -50%)';
        
        // Make draggable
        this.makeTextDraggable(textEl);
        
        this.textOverlays.appendChild(textEl);
        this.textOverlayElements.push(textEl);
        
        this.closeTextModal();
    }
    
    makeTextDraggable(element) {
        let isDragging = false;
        let currentX, currentY, initialX, initialY;
        
        element.addEventListener('mousedown', (e) => {
            isDragging = true;
            initialX = e.clientX - element.offsetLeft;
            initialY = e.clientY - element.offsetTop;
            element.classList.add('selected');
            this.selectedTextOverlay = element;
        });
        
        document.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            e.preventDefault();
            currentX = e.clientX - initialX;
            currentY = e.clientY - initialY;
            element.style.left = currentX + 'px';
            element.style.top = currentY + 'px';
            element.style.transform = 'none';
        });
        
        document.addEventListener('mouseup', () => {
            if (isDragging) {
                isDragging = false;
            }
        });
        
        // Double click to remove
        element.addEventListener('dblclick', () => {
            element.remove();
            this.textOverlayElements = this.textOverlayElements.filter(el => el !== element);
        });
    }
    
    applyFilter(ctx, imageData) {
        const data = imageData.data;
        const width = imageData.width;
        const height = imageData.height;
        
        switch (this.currentFilter) {
            case 'vintage':
                for (let i = 0; i < data.length; i += 4) {
                    data[i] = Math.min(255, data[i] * 1.1);
                    data[i + 1] = Math.min(255, data[i + 1] * 0.95);
                    data[i + 2] = Math.min(255, data[i + 2] * 0.9);
                }
                break;
            case 'sepia':
                for (let i = 0; i < data.length; i += 4) {
                    const r = data[i];
                    const g = data[i + 1];
                    const b = data[i + 2];
                    data[i] = Math.min(255, (r * 0.393) + (g * 0.769) + (b * 0.189));
                    data[i + 1] = Math.min(255, (r * 0.349) + (g * 0.686) + (b * 0.168));
                    data[i + 2] = Math.min(255, (r * 0.272) + (g * 0.534) + (b * 0.131));
                }
                break;
            case 'blackwhite':
                for (let i = 0; i < data.length; i += 4) {
                    const gray = (data[i] + data[i + 1] + data[i + 2]) / 3;
                    data[i] = gray;
                    data[i + 1] = gray;
                    data[i + 2] = gray;
                }
                break;
            case 'vibrant':
                for (let i = 0; i < data.length; i += 4) {
                    data[i] = Math.min(255, data[i] * 1.3);
                    data[i + 1] = Math.min(255, data[i + 1] * 1.2);
                    data[i + 2] = Math.min(255, data[i + 2] * 1.1);
                }
                break;
            case 'cool':
                for (let i = 0; i < data.length; i += 4) {
                    data[i] = Math.min(255, data[i] * 0.9);
                    data[i + 1] = Math.min(255, data[i + 1] * 0.95);
                    data[i + 2] = Math.min(255, data[i + 2] * 1.2);
                }
                break;
            case 'warm':
                for (let i = 0; i < data.length; i += 4) {
                    data[i] = Math.min(255, data[i] * 1.2);
                    data[i + 1] = Math.min(255, data[i + 1] * 1.1);
                    data[i + 2] = Math.min(255, data[i + 2] * 0.9);
                }
                break;
            case 'invert':
                for (let i = 0; i < data.length; i += 4) {
                    data[i] = 255 - data[i];
                    data[i + 1] = 255 - data[i + 1];
                    data[i + 2] = 255 - data[i + 2];
                }
                break;
            case 'posterize':
                const levels = 4;
                for (let i = 0; i < data.length; i += 4) {
                    data[i] = Math.floor(data[i] / (256 / levels)) * (256 / levels);
                    data[i + 1] = Math.floor(data[i + 1] / (256 / levels)) * (256 / levels);
                    data[i + 2] = Math.floor(data[i + 2] / (256 / levels)) * (256 / levels);
                }
                break;
            case 'cyanotype':
                for (let i = 0; i < data.length; i += 4) {
                    const r = data[i];
                    const g = data[i + 1];
                    const b = data[i + 2];
                    const gray = (r + g + b) / 3;
                    data[i] = Math.min(255, gray * 0.9);
                    data[i + 1] = Math.min(255, gray * 1.1);
                    data[i + 2] = Math.min(255, gray * 1.2);
                }
                break;
            case 'noir':
                for (let i = 0; i < data.length; i += 4) {
                    const r = data[i];
                    const g = data[i + 1];
                    const b = data[i + 2];
                    const gray = (r * 0.299 + g * 0.587 + b * 0.114);
                    data[i] = Math.max(0, gray - 20);
                    data[i + 1] = Math.max(0, gray - 20);
                    data[i + 2] = Math.max(0, gray - 20);
                }
                break;
            case 'saturated':
                for (let i = 0; i < data.length; i += 4) {
                    const r = data[i];
                    const g = data[i + 1];
                    const b = data[i + 2];
                    const max = Math.max(r, g, b);
                    const min = Math.min(r, g, b);
                    const delta = max - min;
                    if (delta > 0) {
                        const s = delta / max;
                        const newS = Math.min(1, s * 1.5);
                        const scale = newS / s;
                        data[i] = Math.min(255, r * scale);
                        data[i + 1] = Math.min(255, g * scale);
                        data[i + 2] = Math.min(255, b * scale);
                    }
                }
                break;
            case 'desaturated':
                for (let i = 0; i < data.length; i += 4) {
                    const r = data[i];
                    const g = data[i + 1];
                    const b = data[i + 2];
                    const gray = (r + g + b) / 3;
                    data[i] = r * 0.5 + gray * 0.5;
                    data[i + 1] = g * 0.5 + gray * 0.5;
                    data[i + 2] = b * 0.5 + gray * 0.5;
                }
                break;
            case 'highcontrast':
                for (let i = 0; i < data.length; i += 4) {
                    data[i] = data[i] < 128 ? data[i] * 0.5 : Math.min(255, (data[i] - 128) * 2 + 128);
                    data[i + 1] = data[i + 1] < 128 ? data[i + 1] * 0.5 : Math.min(255, (data[i + 1] - 128) * 2 + 128);
                    data[i + 2] = data[i + 2] < 128 ? data[i + 2] * 0.5 : Math.min(255, (data[i + 2] - 128) * 2 + 128);
                }
                break;
            case 'lowcontrast':
                for (let i = 0; i < data.length; i += 4) {
                    data[i] = 128 + (data[i] - 128) * 0.6;
                    data[i + 1] = 128 + (data[i + 1] - 128) * 0.6;
                    data[i + 2] = 128 + (data[i + 2] - 128) * 0.6;
                }
                break;
            case 'redtint':
                for (let i = 0; i < data.length; i += 4) {
                    data[i] = Math.min(255, data[i] * 1.3);
                    data[i + 1] = Math.min(255, data[i + 1] * 0.9);
                    data[i + 2] = Math.min(255, data[i + 2] * 0.9);
                }
                break;
            case 'greentint':
                for (let i = 0; i < data.length; i += 4) {
                    data[i] = Math.min(255, data[i] * 0.9);
                    data[i + 1] = Math.min(255, data[i + 1] * 1.3);
                    data[i + 2] = Math.min(255, data[i + 2] * 0.9);
                }
                break;
            case 'bluetint':
                for (let i = 0; i < data.length; i += 4) {
                    data[i] = Math.min(255, data[i] * 0.9);
                    data[i + 1] = Math.min(255, data[i + 1] * 0.9);
                    data[i + 2] = Math.min(255, data[i + 2] * 1.3);
                }
                break;
            case 'solarize':
                for (let i = 0; i < data.length; i += 4) {
                    data[i] = data[i] > 128 ? 255 - data[i] : data[i];
                    data[i + 1] = data[i + 1] > 128 ? 255 - data[i + 1] : data[i + 1];
                    data[i + 2] = data[i + 2] > 128 ? 255 - data[i + 2] : data[i + 2];
                }
                break;
            case 'emboss':
                // Simple emboss effect using edge detection
                const tempData = new Uint8ClampedArray(data);
                for (let y = 1; y < height - 1; y++) {
                    for (let x = 1; x < width - 1; x++) {
                        const idx = (y * width + x) * 4;
                        const idxUp = ((y - 1) * width + x) * 4;
                        const idxLeft = (y * width + (x - 1)) * 4;
                        
                        const gray = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
                        const grayUp = (data[idxUp] + data[idxUp + 1] + data[idxUp + 2]) / 3;
                        const grayLeft = (data[idxLeft] + data[idxLeft + 1] + data[idxLeft + 2]) / 3;
                        
                        const diff = gray - grayUp + 128;
                        const val = Math.max(0, Math.min(255, diff));
                        tempData[idx] = val;
                        tempData[idx + 1] = val;
                        tempData[idx + 2] = val;
                    }
                }
                for (let i = 0; i < data.length; i += 4) {
                    data[i] = tempData[i];
                    data[i + 1] = tempData[i + 1];
                    data[i + 2] = tempData[i + 2];
                }
                break;
        }
        
        return imageData;
    }
    
    applyLensDistortion(ctx, width, height) {
        const imageData = ctx.getImageData(0, 0, width, height);
        const data = imageData.data;
        const newData = new Uint8ClampedArray(data);
        const centerX = width / 2;
        const centerY = height / 2;
        const maxRadius = Math.sqrt(centerX * centerX + centerY * centerY);
        
        // Handle blur separately - optimized two-pass box blur
        if (this.currentLens === 'blur') {
            const blurRadius = 3; // Reduced for performance
            const tempData = new Uint8ClampedArray(data);
            
            // Horizontal pass
            for (let y = 0; y < height; y++) {
                for (let x = blurRadius; x < width - blurRadius; x++) {
                    let r = 0, g = 0, b = 0;
                    for (let dx = -blurRadius; dx <= blurRadius; dx++) {
                        const idx = (y * width + (x + dx)) * 4;
                        r += data[idx];
                        g += data[idx + 1];
                        b += data[idx + 2];
                    }
                    const idx = (y * width + x) * 4;
                    const count = blurRadius * 2 + 1;
                    tempData[idx] = r / count;
                    tempData[idx + 1] = g / count;
                    tempData[idx + 2] = b / count;
                    tempData[idx + 3] = data[idx + 3];
                }
            }
            
            // Vertical pass
            for (let y = blurRadius; y < height - blurRadius; y++) {
                for (let x = blurRadius; x < width - blurRadius; x++) {
                    let r = 0, g = 0, b = 0;
                    for (let dy = -blurRadius; dy <= blurRadius; dy++) {
                        const idx = ((y + dy) * width + x) * 4;
                        r += tempData[idx];
                        g += tempData[idx + 1];
                        b += tempData[idx + 2];
                    }
                    const idx = (y * width + x) * 4;
                    const count = blurRadius * 2 + 1;
                    newData[idx] = r / count;
                    newData[idx + 1] = g / count;
                    newData[idx + 2] = b / count;
                    newData[idx + 3] = data[idx + 3];
                }
            }
            ctx.putImageData(new ImageData(newData, width, height), 0, 0);
            return;
        }
        
        // Handle pixelate separately
        if (this.currentLens === 'pixelate') {
            const pixelSize = 10;
            for (let y = 0; y < height; y += pixelSize) {
                for (let x = 0; x < width; x += pixelSize) {
                    let r = 0, g = 0, b = 0, count = 0;
                    for (let dy = 0; dy < pixelSize && y + dy < height; dy++) {
                        for (let dx = 0; dx < pixelSize && x + dx < width; dx++) {
                            const idx = ((y + dy) * width + (x + dx)) * 4;
                            r += data[idx];
                            g += data[idx + 1];
                            b += data[idx + 2];
                            count++;
                        }
                    }
                    r = Math.floor(r / count);
                    g = Math.floor(g / count);
                    b = Math.floor(b / count);
                    for (let dy = 0; dy < pixelSize && y + dy < height; dy++) {
                        for (let dx = 0; dx < pixelSize && x + dx < width; dx++) {
                            const idx = ((y + dy) * width + (x + dx)) * 4;
                            newData[idx] = r;
                            newData[idx + 1] = g;
                            newData[idx + 2] = b;
                            newData[idx + 3] = data[idx + 3];
                        }
                    }
                }
            }
            ctx.putImageData(new ImageData(newData, width, height), 0, 0);
            return;
        }
        
        // Handle geometric distortions
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const dx = x - centerX;
                const dy = y - centerY;
                const distance = Math.sqrt(dx * dx + dy * dy);
                const angle = Math.atan2(dy, dx);
                
                let newX = x, newY = y;
                const normalizedDistance = distance / maxRadius;
                
                switch (this.currentLens) {
                    case 'fisheye':
                        const fisheyeRadius = distance * (1 + normalizedDistance * 0.5);
                        newX = centerX + Math.cos(angle) * fisheyeRadius;
                        newY = centerY + Math.sin(angle) * fisheyeRadius;
                        break;
                    case 'bulge':
                        const bulgeFactor = 1 - normalizedDistance * 0.3;
                        newX = centerX + dx * bulgeFactor;
                        newY = centerY + dy * bulgeFactor;
                        break;
                    case 'pinch':
                        const pinchFactor = 1 + normalizedDistance * 0.3;
                        newX = centerX + dx * pinchFactor;
                        newY = centerY + dy * pinchFactor;
                        break;
                    case 'swirl':
                        const swirlAmount = normalizedDistance * 2;
                        const newAngle = angle + swirlAmount;
                        newX = centerX + Math.cos(newAngle) * distance;
                        newY = centerY + Math.sin(newAngle) * distance;
                        break;
                    case 'tunnel':
                        const tunnelFactor = 1 + normalizedDistance * 0.5;
                        newX = centerX + dx * tunnelFactor;
                        newY = centerY + dy * tunnelFactor;
                        break;
                    case 'wave':
                        const waveAmount = Math.sin(x * 0.1) * 10;
                        newX = x;
                        newY = y + waveAmount;
                        break;
                    case 'kaleidoscope':
                        const segments = 6;
                        const segmentAngle = (Math.PI * 2) / segments;
                        const normalizedAngle = (angle % segmentAngle + segmentAngle) % segmentAngle;
                        const newAngle2 = normalizedAngle;
                        newX = centerX + Math.cos(newAngle2) * distance;
                        newY = centerY + Math.sin(newAngle2) * distance;
                        break;
                    case 'mirror':
                        newX = width - x;
                        newY = y;
                        break;
                    case 'ripple':
                        const rippleDistance = distance;
                        const rippleAmount = Math.sin(rippleDistance * 0.1) * 5;
                        newX = centerX + dx * (1 + rippleAmount / distance);
                        newY = centerY + dy * (1 + rippleAmount / distance);
                        break;
                    case 'zoom':
                        const zoomFactor = 1 - normalizedDistance * 0.4;
                        newX = centerX + dx * zoomFactor;
                        newY = centerY + dy * zoomFactor;
                        break;
                    case 'square':
                        // Square distortion - creates rectangular/square pattern
                        const squareX = Math.abs(dx) / centerX;
                        const squareY = Math.abs(dy) / centerY;
                        const squareFactor = Math.max(squareX, squareY);
                        newX = centerX + dx * (1 + squareFactor * 0.3);
                        newY = centerY + dy * (1 + squareFactor * 0.3);
                        break;
                    case 'root':
                        // Root distortion - uses square root function for smooth compression
                        const rootFactor = Math.sqrt(normalizedDistance);
                        newX = centerX + dx * rootFactor;
                        newY = centerY + dy * rootFactor;
                        break;
                    default:
                        newX = x;
                        newY = y;
                }
                
                // Sample from the original image using bilinear interpolation
                const x1 = Math.floor(newX);
                const y1 = Math.floor(newY);
                const x2 = x1 + 1;
                const y2 = y1 + 1;
                
                if (x1 >= 0 && x2 < width && y1 >= 0 && y2 < height) {
                    const fx = newX - x1;
                    const fy = newY - y1;
                    
                    const idx1 = (y1 * width + x1) * 4;
                    const idx2 = (y1 * width + x2) * 4;
                    const idx3 = (y2 * width + x1) * 4;
                    const idx4 = (y2 * width + x2) * 4;
                    
                    const idx = (y * width + x) * 4;
                    
                    for (let c = 0; c < 3; c++) {
                        const val = 
                            data[idx1 + c] * (1 - fx) * (1 - fy) +
                            data[idx2 + c] * fx * (1 - fy) +
                            data[idx3 + c] * (1 - fx) * fy +
                            data[idx4 + c] * fx * fy;
                        newData[idx + c] = Math.round(val);
                    }
                    newData[idx + 3] = data[idx + 3];
                } else {
                    const idx = (y * width + x) * 4;
                    newData[idx] = data[idx];
                    newData[idx + 1] = data[idx + 1];
                    newData[idx + 2] = data[idx + 2];
                    newData[idx + 3] = data[idx + 3];
                }
            }
        }
        
        ctx.putImageData(new ImageData(newData, width, height), 0, 0);
    }
    
    render() {
        // If a gallery image is selected, show it instead of camera
        if (this.selectedImage && this.selectedImageDataUrl) {
            this.renderSelectedImage();
            return;
        }
        
        if (this.isFrozen) {
            this.renderFrozen();
            return;
        }
        
        if (!this.video || this.video.readyState !== this.video.HAVE_ENOUGH_DATA) {
            return;
        }
        
        const { width, height } = this.videoCanvas;
        
        // Draw video frame with proper cropping and centering
        this.drawVideoFrame(this.videoCtx, width, height);
        
        // Apply filter
        if (this.currentFilter !== 'none') {
            const imageData = this.videoCtx.getImageData(0, 0, width, height);
            const processedData = this.applyFilter(this.videoCtx, imageData);
            this.videoCtx.putImageData(processedData, 0, 0);
        }
        
        // Apply lens distortion
        if (this.currentLens !== 'none') {
            this.applyLensDistortion(this.videoCtx, width, height);
        }
    }
    
    renderSelectedImage() {
        if (!this.selectedImageElement || !this.selectedImageDataUrl) return;
        
        const { width, height } = this.videoCanvas;
        
        // Only render if image is loaded
        if (!this.selectedImageElement.complete) {
            // Wait for image to load
            this.selectedImageElement.onload = () => {
                this.renderSelectedImage();
            };
            return;
        }
        
        this.videoCtx.clearRect(0, 0, width, height);
        
        // Calculate aspect ratios
        const imgAspect = this.selectedImageElement.width / this.selectedImageElement.height;
        const canvasAspect = width / height;
        
        let drawWidth, drawHeight, drawX, drawY;
        
        if (imgAspect > canvasAspect) {
            // Image is wider - fit to width
            drawWidth = width;
            drawHeight = width / imgAspect;
            drawX = 0;
            drawY = (height - drawHeight) / 2;
        } else {
            // Image is taller - fit to height
            drawWidth = height * imgAspect;
            drawHeight = height;
            drawX = (width - drawWidth) / 2;
            drawY = 0;
        }
        
        this.videoCtx.drawImage(this.selectedImageElement, drawX, drawY, drawWidth, drawHeight);
    }
    
    renderFrozen() {
        if (!this.frozenImage) return;
        
        const { width, height } = this.videoCanvas;
        this.videoCtx.clearRect(0, 0, width, height);
        this.videoCtx.drawImage(this.frozenImage, 0, 0, width, height);
    }
    
    startRenderLoop() {
        const loop = () => {
            this.render();
            this.animationFrame = requestAnimationFrame(loop);
        };
        loop();
    }
    
    async getCleanImage() {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const { width, height } = this.videoCanvas;
        
        canvas.width = width;
        canvas.height = height;
        
        // If a gallery image is selected, use it
        if (this.selectedImage && this.selectedImageDataUrl) {
            return new Promise((resolve) => {
                const img = new Image();
                img.onload = () => {
                    // Calculate aspect ratios
                    const imgAspect = img.width / img.height;
                    const canvasAspect = width / height;
                    
                    let drawWidth, drawHeight, drawX, drawY;
                    
                    if (imgAspect > canvasAspect) {
                        // Image is wider - fit to width
                        drawWidth = width;
                        drawHeight = width / imgAspect;
                        drawX = 0;
                        drawY = (height - drawHeight) / 2;
                    } else {
                        // Image is taller - fit to height
                        drawWidth = height * imgAspect;
                        drawHeight = height;
                        drawX = (width - drawWidth) / 2;
                        drawY = 0;
                    }
                    
                    ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);
                    resolve(canvas);
                };
                img.src = this.selectedImageDataUrl;
            });
        }
        
        if (this.isFrozen && this.frozenImage) {
            ctx.drawImage(this.frozenImage, 0, 0, width, height);
        } else {
            // Draw video frame (mirrored and cropped)
            this.drawVideoFrame(ctx, width, height);
            
            // Apply filter
            if (this.currentFilter !== 'none') {
                const imageData = ctx.getImageData(0, 0, width, height);
                const processedData = this.applyFilter(ctx, imageData);
                ctx.putImageData(processedData, 0, 0);
            }
            
            // Apply lens distortion
            if (this.currentLens !== 'none') {
                this.applyLensDistortion(ctx, width, height);
            }
        }
        
        return canvas;
    }
    
    async getDrawnImage() {
        const canvas = await this.getCleanImage();
        const ctx = canvas.getContext('2d');
        
        // Draw drawing layer
        ctx.drawImage(this.drawCanvas, 0, 0);
        
        // Draw text overlays
        const textCanvas = document.createElement('canvas');
        textCanvas.width = canvas.width;
        textCanvas.height = canvas.height;
        const textCtx = textCanvas.getContext('2d');
        
        this.textOverlayElements.forEach(textEl => {
            const rect = textEl.getBoundingClientRect();
            const containerRect = this.textOverlays.getBoundingClientRect();
            
            if (containerRect.width === 0 || containerRect.height === 0) return;
            
            const scaleX = canvas.width / containerRect.width;
            const scaleY = canvas.height / containerRect.height;
            
            textCtx.save();
            const fontSize = parseFloat(textEl.style.fontSize);
            const fontFamily = getComputedStyle(textEl).fontFamily || 'sans-serif';
            textCtx.font = `bold ${fontSize * scaleY}px ${fontFamily}`;
            textCtx.fillStyle = textEl.style.color;
            textCtx.textAlign = 'center';
            textCtx.textBaseline = 'middle';
            
            // Add text shadow
            textCtx.shadowColor = 'rgba(0, 0, 0, 0.8)';
            textCtx.shadowBlur = 4;
            textCtx.shadowOffsetX = 2;
            textCtx.shadowOffsetY = 2;
            
            const x = (rect.left - containerRect.left + rect.width / 2) * scaleX;
            const y = (rect.top - containerRect.top + rect.height / 2) * scaleY;
            
            textCtx.fillText(textEl.textContent, x, y);
            textCtx.restore();
        });
        
        ctx.drawImage(textCanvas, 0, 0);
        
        return canvas;
    }
    
    async saveImage(type, format) {
        const canvas = type === 'clean' ? await this.getCleanImage() : await this.getDrawnImage();
        const mimeType = format === 'jpg' ? 'image/jpeg' : 'image/png';
        const quality = format === 'jpg' ? 0.92 : undefined;
        
        canvas.toBlob((blob) => {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `lacam-${type}-${Date.now()}.${format}`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }, mimeType, quality);
    }
    
    async copyToClipboard(type) {
        try {
            const canvas = type === 'clean' ? await this.getCleanImage() : await this.getDrawnImage();
            canvas.toBlob(async (blob) => {
                await navigator.clipboard.write([
                    new ClipboardItem({ [blob.type]: blob })
                ]);
                alert(`Image copied to clipboard!`);
            });
        } catch (error) {
            console.error('Error copying to clipboard:', error);
            alert('Failed to copy to clipboard. Please try saving the image instead.');
        }
    }
}

// Initialize app when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => new LaCam());
} else {
    new LaCam();
}
