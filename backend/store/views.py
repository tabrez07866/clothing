import json
import os
import re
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


def _extract_public_id(url: str) -> str | None:
    match = re.search(r"/upload/(?:v\d+/)?(.+?)\.[a-zA-Z0-9]+$", url)
    return match.group(1) if match else None


@csrf_exempt
def upload_image(request):
    if request.method not in ("POST", "DELETE"):
        return JsonResponse({"error": "POST or DELETE required"}, status=405)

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
        return JsonResponse({"error": "No permission to manage media"}, status=403)

    if request.method == "DELETE":
        try:
            body = json.loads(request.body or "{}")
        except json.JSONDecodeError:
            return JsonResponse({"error": "Invalid JSON"}, status=400)
        url = body.get("url", "")
        public_id = _extract_public_id(url)
        if not public_id:
            return JsonResponse({"error": "Invalid Cloudinary URL"}, status=400)
        result = cloudinary.uploader.destroy(public_id)
        return JsonResponse({"deleted": True, "result": result.get("result")})

    image_file = request.FILES.get("file")
    if not image_file:
        return JsonResponse({"error": "No file uploaded"}, status=400)

    allowed_types = {
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/gif",
        "image/avif",
    }
    if image_file.content_type not in allowed_types:
        return JsonResponse({"error": "Only JPG, PNG, WEBP, GIF, or AVIF images are allowed"}, status=400)

    max_bytes = 5 * 1024 * 1024
    if image_file.size > max_bytes:
        return JsonResponse({"error": "Image size must be 5 MB or less"}, status=400)

    result = cloudinary.uploader.upload(image_file, folder="cloths")
    return JsonResponse({"url": result["secure_url"]})
