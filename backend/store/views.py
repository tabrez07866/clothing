import os
import cloudinary
import cloudinary.uploader
from django.contrib.auth import get_user_model
from django.core.signing import BadSignature, SignatureExpired, TimestampSigner
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt

cloudinary.config(
    cloud_name=os.environ.get("CLOUDINARY_CLOUD_NAME"),
    api_key=os.environ.get("CLOUDINARY_API_KEY"),
    api_secret=os.environ.get("CLOUDINARY_API_SECRET"),
    secure=True,
)

signer = TimestampSigner()
User = get_user_model()


@csrf_exempt
def upload_image(request):
    if request.method != "POST":
        return JsonResponse({"error": "POST required"}, status=405)

    # Verify admin Bearer token (same token used for GraphQL)
    auth = request.META.get("HTTP_AUTHORIZATION", "")
    if not auth.startswith("Bearer "):
        return JsonResponse({"error": "Admin login required"}, status=401)
    try:
        user_id = signer.unsign(auth.split(" ", 1)[1], max_age=86400)
        user = User.objects.get(pk=user_id, is_staff=True)
    except (BadSignature, SignatureExpired, User.DoesNotExist):
        return JsonResponse({"error": "Invalid or expired token"}, status=401)

    if not user.is_superuser and not user.dashboard_menus.filter(key="media").exists():
        return JsonResponse({"error": "No permission to upload media"}, status=403)

    image_file = request.FILES.get("file")
    if not image_file:
        return JsonResponse({"error": "No file uploaded"}, status=400)

    result = cloudinary.uploader.upload(image_file, folder="cloths")
    return JsonResponse({"url": result["secure_url"]})
