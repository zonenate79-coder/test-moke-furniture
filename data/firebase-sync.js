// Firebase SDK v10 (Compat / Web CDN) Integration for Moke Furniture
// Provides real-time cross-device sync between PC, Phone, and all customers.

const firebaseConfig = {
  apiKey: "AIzaSyAOi8r4U0tKN3br89-MeZQO9ZInIV5QRPM",
  authDomain: "moke-furniture.firebaseapp.com",
  projectId: "moke-furniture",
  storageBucket: "moke-furniture.firebasestorage.app",
  messagingSenderId: "451741778257",
  appId: "1:451741778257:web:6edad46fb80547fe20d370",
  measurementId: "G-3QMNME3VBX"
};

// Initialize Firebase
if (typeof firebase !== 'undefined' && !firebase.apps.length) {
  try {
    firebase.initializeApp(firebaseConfig);
    console.log('🔥 Firebase initialized successfully.');
  } catch (err) {
    console.error('Firebase init error:', err);
  }
}

const firestoreDb = (typeof firebase !== 'undefined' && firebase.firestore) ? firebase.firestore() : null;
const firebaseAuth = (typeof firebase !== 'undefined' && firebase.auth) ? firebase.auth() : null;
const firebaseStorage = (typeof firebase !== 'undefined' && firebase.storage) ? firebase.storage() : null;

// Ensure persistent login across page refreshes and redirects
if (firebaseAuth && typeof firebase !== 'undefined' && firebase.auth && firebase.auth.Auth) {
  firebaseAuth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(e => console.warn('Persistence note:', e));
}

window.MokeCloud = {
  COLLECTIONS: {
    PRODUCTS: 'products',
    ORDERS: 'orders'
  },

  // -------------------------------------------------------------
  // PRODUCTS CATALOG SYNC
  // -------------------------------------------------------------
  onProductsSync(callback) {
    if (!firestoreDb) {
      console.warn('Firestore DB not ready for sync.');
      return;
    }
    return firestoreDb.collection(this.COLLECTIONS.PRODUCTS).onSnapshot(
      (snapshot) => {
        if (snapshot.empty) {
          console.log('Firebase collection empty, seeding initial 30 pieces...');
          this.seedInitialProducts();
          return;
        }
        const cloudProducts = [];
        snapshot.forEach(doc => {
          const d = doc.data() || {};
          const rawGallery = Array.isArray(d.images) ? d.images : [];
          const normalizedImages = [d.image, ...rawGallery].filter((u, idx, arr) => typeof u === 'string' && u.trim() && arr.indexOf(u) === idx);
          cloudProducts.push({
            id: doc.id,
            ...d,
            images: normalizedImages
          });
        });
        localStorage.setItem('moke_custom_products', JSON.stringify(cloudProducts));
        console.log(`⚡ Received ${cloudProducts.length} live products from Firebase Cloud.`);
        if (typeof callback === 'function') {
          callback(cloudProducts);
        }
      },
      (error) => {
        console.error('Firestore live sync error:', error);
      }
    );
  },

  async saveProduct(product) {
    if (!firestoreDb) {
      console.error('Firestore DB not available to save product.');
      return false;
    }
    try {
      const docId = product.id;
      const cleanData = {};
      Object.keys(product).forEach(k => {
        if (k !== 'id' && product[k] !== undefined) {
          cleanData[k] = product[k];
        }
      });
      const rawGallery = Array.isArray(cleanData.images) ? cleanData.images : [];
      cleanData.images = [cleanData.image, ...rawGallery]
        .filter((u, idx, arr) => typeof u === 'string' && u.trim() && arr.indexOf(u) === idx);

      const byteSize = new Blob([JSON.stringify(cleanData)]).size;
      if (byteSize > 940000) {
        alert('This product has too many large offline photos for Firestore (max ~940 KB combined). Please wait for cloud upload or remove an extra photo.');
        return false;
      }

      await firestoreDb.collection(this.COLLECTIONS.PRODUCTS).doc(docId).set(cleanData, { merge: true });
      console.log('✅ Successfully saved piece & gallery photos to Cloud Firestore:', docId, `(${cleanData.images.length} photos)`);
      return true;
    } catch (e) {
      console.error('❌ Error saving product to Firebase:', e);
      alert('Firebase Cloud save error: ' + (e.message || e));
      return false;
    }
  },

  async deleteProduct(productId) {
    if (!firestoreDb) return false;
    try {
      await firestoreDb.collection(this.COLLECTIONS.PRODUCTS).doc(productId).delete();
      console.log('✅ Deleted piece from Cloud Firestore:', productId);
      return true;
    } catch (e) {
      console.error('❌ Error deleting product from Firebase:', e);
      return false;
    }
  },

  async seedInitialProducts() {
    if (!firestoreDb || typeof productsData === 'undefined') return;
    try {
      const batch = firestoreDb.batch();
      productsData.forEach(p => {
        const ref = firestoreDb.collection(this.COLLECTIONS.PRODUCTS).doc(p.id);
        const data = { ...p };
        delete data.id;
        batch.set(ref, data);
      });
      await batch.commit();
      console.log('✅ Firebase Cloud Database seeded with 30 Moke Furniture pieces.');
    } catch (e) {
      console.warn('Seed note:', e);
    }
  },

  // -------------------------------------------------------------
  // ORDERS MANAGEMENT & LIVE VERIFICATION
  // -------------------------------------------------------------
  async createCloudOrder(orderData) {
    if (!firestoreDb) {
      // Fallback to local storage if offline
      const localId = 'ord_' + Date.now();
      const localOrders = JSON.parse(localStorage.getItem('moke_db_orders') || '[]');
      localOrders.unshift({ id: localId, ...orderData, createdAt: new Date().toISOString() });
      localStorage.setItem('moke_db_orders', JSON.stringify(localOrders));
      return localId;
    }
    try {
      const payload = {
        ...orderData,
        status: orderData.status || 'pending',
        statusNote: orderData.statusNote || 'Pending verification by Moke Studio.',
        createdAt: new Date().toISOString()
      };
      const docRef = await firestoreDb.collection(this.COLLECTIONS.ORDERS).add(payload);
      console.log('✅ Order placed in Firestore:', docRef.id);
      return docRef.id;
    } catch (e) {
      console.error('Error saving order to cloud:', e);
      return null;
    }
  },

  // Listen to ALL orders (for Builder / Admin panel)
  onOrdersSync(callback) {
    if (!firestoreDb) return;
    return firestoreDb.collection(this.COLLECTIONS.ORDERS)
      .orderBy('createdAt', 'desc')
      .onSnapshot(
        (snapshot) => {
          const orders = [];
          snapshot.forEach(doc => {
            orders.push({ id: doc.id, ...doc.data() });
          });
          if (typeof callback === 'function') callback(orders);
        },
        (error) => {
          console.warn('Orders live sync subscription note:', error);
          // If indexing is needed or error, try unsorted
          firestoreDb.collection(this.COLLECTIONS.ORDERS).onSnapshot(s => {
            const list = [];
            s.forEach(d => list.push({ id: d.id, ...d.data() }));
            list.sort((a,b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
            if (typeof callback === 'function') callback(list);
          });
        }
      );
  },

  // Update order status (Approve / Reject / Pending)
  async updateOrderStatus(orderId, status, note = '') {
    if (!firestoreDb) return false;
    try {
      await firestoreDb.collection(this.COLLECTIONS.ORDERS).doc(orderId).update({
        status: status, // 'pending', 'approved', 'rejected'
        statusNote: note || (status === 'approved' ? 'Order approved! We will contact you soon.' : (status === 'rejected' ? 'Payment screenshot rejected or invalid.' : 'Pending review.')),
        updatedAt: new Date().toISOString()
      });
      console.log(`✅ Order ${orderId} updated to ${status}`);
      return true;
    } catch (e) {
      console.error('Error updating order status:', e);
      return false;
    }
  },

  // Delete an order
  async deleteOrder(orderId) {
    if (!firestoreDb) return false;
    try {
      await firestoreDb.collection(this.COLLECTIONS.ORDERS).doc(orderId).delete();
      return true;
    } catch (e) {
      console.error('Error deleting order:', e);
      return false;
    }
  },

  // -------------------------------------------------------------
  // CUSTOMER AUTHENTICATION (Firebase Auth)
  // -------------------------------------------------------------
  async signUp(email, password, displayName = '') {
    if (!firebaseAuth) throw new Error('Firebase Auth is not available.');
    const userCredential = await firebaseAuth.createUserWithEmailAndPassword(email, password);
    if (displayName && userCredential.user) {
      await userCredential.user.updateProfile({ displayName: displayName });
    }
    return userCredential.user;
  },

  async signIn(email, password) {
    if (!firebaseAuth) throw new Error('Firebase Auth is not available.');
    const userCredential = await firebaseAuth.signInWithEmailAndPassword(email, password);
    return userCredential.user;
  },

  async signInWithGoogle() {
    if (!firebaseAuth) throw new Error('Firebase Auth is not available.');
    const provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      // Try popup first (works directly on both desktop & mobile without losing session)
      const result = await firebaseAuth.signInWithPopup(provider);
      return result.user;
    } catch (err) {
      if (err.code === 'auth/popup-blocked' || err.code === 'auth/cancelled-popup-request') {
        // Fallback to redirect if popup is blocked
        await firebaseAuth.signInWithRedirect(provider);
        return null;
      }
      if (err.code === 'auth/configuration-not-found') {
        throw new Error('Google Sign-In is not enabled yet in your Firebase project. Please enable Google in Firebase Console -> Authentication -> Sign-in method.');
      }
      if (err.code === 'auth/unauthorized-domain') {
        throw new Error('This domain is not authorized in Firebase. Please add zonenate79-coder.github.io in Firebase Console -> Authentication -> Settings -> Authorized domains.');
      }
      throw err;
    }
  },

  async handleRedirectLogin(callback) {
    if (!firebaseAuth || typeof firebaseAuth.getRedirectResult !== 'function') return;
    try {
      const result = await firebaseAuth.getRedirectResult();
      if (result && result.user) {
        console.log('✅ Logged in via Google redirect:', result.user.email);
        if (typeof callback === 'function') callback(result.user);
      }
    } catch (err) {
      if (err && err.code && err.code !== 'auth/popup-closed-by-user') {
        console.warn('Redirect sign-in notice:', err);
      }
    }
  },

  async sendPasswordReset(email) {
    if (!firebaseAuth) throw new Error('Firebase Auth is not available.');
    await firebaseAuth.sendPasswordResetEmail(email);
    return true;
  },

  async signOut() {
    if (!firebaseAuth) return;
    await firebaseAuth.signOut();
  },

  onAuthChange(callback) {
    if (!firebaseAuth) return;
    return firebaseAuth.onAuthStateChanged(user => {
      if (typeof callback === 'function') callback(user);
    });
  },

  getCurrentUser() {
    return firebaseAuth ? firebaseAuth.currentUser : null;
  },

  // -------------------------------------------------------------
  // CLOUD STORAGE (3D .glb & Image Uploads)
  // -------------------------------------------------------------
  async upload3DModel(file, onProgress) {
    if (!file) throw new Error('No file provided');
    
    // First try Firebase Storage if available
    if (firebaseStorage) {
      try {
        const sanitizedName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
        const storagePath = `models/${Date.now()}_${sanitizedName}`;
        const storageRef = firebaseStorage.ref().child(storagePath);
        
        const uploadTask = storageRef.put(file, { contentType: 'model/gltf-binary' });
        
        return await new Promise((resolve, reject) => {
          uploadTask.on(
            'state_changed',
            (snapshot) => {
              if (typeof onProgress === 'function' && snapshot.totalBytes > 0) {
                const percent = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
                onProgress(percent);
              }
            },
            (error) => {
              console.warn('Firebase Storage upload warning:', error);
              reject(error);
            },
            async () => {
              try {
                const downloadURL = await uploadTask.snapshot.ref.getDownloadURL();
                resolve(downloadURL);
              } catch (err) {
                reject(err);
              }
            }
          );
        });
      } catch (err) {
        console.warn('Firebase Storage upload failed, attempting fallback...', err);
      }
    }
    
    // Fallback: Read as base64 data URL for smaller files or throw descriptive error
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target.result);
      reader.onerror = (e) => reject(new Error('Failed to read file locally'));
      reader.readAsDataURL(file);
    });
  },

  // Submit customer feedback to Firestore
  async submitFeedback(feedbackData) {
    if (!firestoreDb) return false;
    try {
      await firestoreDb.collection('feedback').add({
        ...feedbackData,
        createdAt: new Date().toISOString(),
        status: 'unread'
      });
      return true;
    } catch(e) {
      console.warn('Feedback submit error:', e);
      return false;
    }
  },

  // Load all feedback from Firestore (admin use)
  async loadFeedback(callback) {
    if (!firestoreDb) { if(callback) callback([]); return; }
    try {
      firestoreDb.collection('feedback').orderBy('createdAt', 'desc').limit(100)
        .onSnapshot(snapshot => {
          const items = [];
          snapshot.forEach(doc => items.push({ id: doc.id, ...doc.data() }));
          if (callback) callback(items);
        });
    } catch(e) {
      console.warn('Load feedback error:', e);
      if(callback) callback([]);
    }
  },

  // Mark feedback as read
  async markFeedbackRead(id) {
    if (!firestoreDb) return;
    try { await firestoreDb.collection('feedback').doc(id).update({ status: 'read' }); }
    catch(e) {}
  },

  // Delete feedback
  async deleteFeedback(id) {
    if (!firestoreDb) return;
    try { await firestoreDb.collection('feedback').doc(id).delete(); }
    catch(e) {}
  },
  // -------------------------------------------------------------
  // SITE SETTINGS (contact, location, delivery) - edited from the admin
  // -------------------------------------------------------------
  onSiteSettings(callback) {
    if (!firestoreDb) return;
    return firestoreDb.collection('settings').doc('site').onSnapshot(
      (doc) => { if (typeof callback === 'function') callback(doc.exists ? doc.data() : null); },
      (err) => console.warn('Site settings sync note:', err)
    );
  },

  async getSiteSettings() {
    if (!firestoreDb) return null;
    try {
      const doc = await firestoreDb.collection('settings').doc('site').get();
      return doc.exists ? doc.data() : null;
    } catch (e) {
      console.warn('Site settings read note:', e);
      return null;
    }
  },

  async saveSiteSettings(data) {
    if (!firestoreDb) return false;
    try {
      await firestoreDb.collection('settings').doc('site').set({ ...data, updatedAt: new Date().toISOString() }, { merge: true });
      return true;
    } catch (e) {
      console.error('Error saving site settings:', e);
      alert('Could not save settings: ' + (e.message || e));
      return false;
    }
  },

  // Shrink a payment screenshot to a small JPEG (about 150-250 KB) so it can be
  // stored inside the order itself. Deleting the order deletes the receipt too.
  async prepareReceipt(fileOrDataUrl) {
    const src = typeof fileOrDataUrl === 'string'
      ? fileOrDataUrl
      : await new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(r.result);
          r.onerror = () => reject(new Error('Could not read the screenshot. Please try again.'));
          r.readAsDataURL(fileOrDataUrl);
        });

    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('This image could not be read. Please upload a PNG or JPG screenshot.'));
      im.src = src;
    });

    const MAX_CHARS = 260000; // about 190 KB of image data
    let maxSide = 1600;
    let quality = 0.72;

    for (let attempt = 0; attempt < 10; attempt++) {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const out = canvas.toDataURL('image/jpeg', quality);
      if (out.length <= MAX_CHARS) return out;
      if (quality > 0.5) {
        quality = Math.max(0.5, quality - 0.08);
      } else {
        maxSide = Math.round(maxSide * 0.85);
      }
    }
    throw new Error('This screenshot is too large. Please crop it and try again.');
  }
};

// Ensure global accessibility across all contexts
var MokeCloud = window.MokeCloud;
