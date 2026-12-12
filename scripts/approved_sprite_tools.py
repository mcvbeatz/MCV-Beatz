"""Shared alpha cleanup for approved sprite extraction (offline only)."""
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

def clean_source(im,element,neutral_matte=False):
    a=np.array(im.convert('RGBA'));rgb=a[:,:,:3].astype(float);alpha=a[:,:,3].astype(float)
    if neutral_matte:
        # The side export retains pale neutral fog in its alpha. Separate the
        # purple/gold artwork from that backing, preserving enclosed highlights.
        chroma=rgb.max(2)-rgb.min(2)
        ink=((chroma>55)&(alpha>85)) | (alpha>225)
        mask=ndimage.binary_fill_holes(ink)
        alpha=np.minimum(alpha,np.asarray(Image.fromarray((mask*255).astype('uint8')).filter(ImageFilter.GaussianBlur(.45))))
    elif element=='phoenix':
        # The supplied Phoenix alpha still contains an opaque neutral sheet
        # backing. Isolate the saturated flame/feather silhouette, retaining
        # enclosed light-colored armor and blade highlights.
        chroma=rgb.max(2)-rgb.min(2)
        ink=(chroma>70) & (alpha>100) & (rgb[:,:,0]>rgb[:,:,2]+45)
        mask=ndimage.binary_fill_holes(ink)
        alpha=np.minimum(alpha,np.asarray(Image.fromarray((mask*255).astype('uint8')).filter(ImageFilter.GaussianBlur(.45))))
    else:
        # Discard very faint leftover sheet backing while retaining translucent
        # magic, antialiasing, and original RGB pixels.
        alpha=np.clip((alpha-24)*255/231,0,255)
    labels,n=ndimage.label(alpha>12);sizes=np.bincount(labels.ravel())
    alpha[(labels>0)&(sizes[labels]<8)]=0
    # Remove only detached components cut by a cell boundary (plaque tips or a
    # neighboring pose), and detached flat neutral ground shadows. The renderer
    # already draws the world shadow. Keep separate spell/projectile artwork.
    for label,region in enumerate(ndimage.find_objects(labels),1):
        if region is None:continue
        yy,xx=region;component=labels==label
        touches=yy.start==0 or xx.start==0 or yy.stop==alpha.shape[0] or xx.stop==alpha.shape[1]
        neutral=np.mean(rgb.max(2)[component]-rgb.min(2)[component])<28
        flat=(xx.stop-xx.start)>4*(yy.stop-yy.start)
        if (touches and sizes[label]<1500) or (neutral and flat and sizes[label]<3000):alpha[component]=0
    a[:,:,3]=alpha.astype('uint8');a[a[:,:,3]==0,:3]=0
    return Image.fromarray(a)
